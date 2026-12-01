import type { InterviewFeedback, TranscriptLine } from '#shared/types/interview'
import { scoreTranscript } from './xai'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const minimumCallSeconds = 180
const skippedCalls = new Set<string>()

interface TranscriptionData {
  conversation_id?: string
  agent_id?: string
  user_id?: string
  transcript?: unknown[]
  metadata?: { call_duration_secs?: unknown }
  conversation_initiation_client_data?: {
    dynamic_variables?: Record<string, unknown>
  }
}

/** A call that ends within 3 minutes is not scored or stored. */
export function callTooShort(seconds: number) {
  return Number.isFinite(seconds) && seconds <= minimumCallSeconds
}

/** Remember a short call so a later webhook does not score it. */
export function skipInterview(conversationId: string) {
  skippedCalls.add(conversationId)
}

/** Score one finished conversation and store it. Throws when a retry could still succeed. */
export async function recordTranscription(data: TranscriptionData | undefined) {
  const conversationId = text(data?.conversation_id)
  const variables = data?.conversation_initiation_client_data?.dynamic_variables ?? {}
  // Coaching and warm-up calls use their own storage and are never scored as interviews.
  if (variables.session_kind === 'coaching' || variables.session_kind === 'warmup') {
    return
  }
  const userId = text(data?.user_id) || text(variables.user_id)
  if (!conversationId || !uuid.test(userId)) {
    console.error('[elevenlabs] transcription has no account to attach it to')
    return
  }
  const duration = Number(data?.metadata?.call_duration_secs)
  if (skippedCalls.has(conversationId) || callTooShort(duration)) {
    console.info(`[elevenlabs] ${conversationId} ended within 3 minutes, not saved`)
    return
  }

  await storeInterview({
    userId,
    conversationId,
    transcript: lines(data?.transcript),
    variables,
    durationSeconds: duration,
  })
}

/** Score a transcript the candidate already has and store it under their account. */
export async function storeInterview(input: {
  userId: string
  conversationId: string
  transcript: TranscriptLine[]
  variables: Record<string, unknown>
  /** How long the call lasted. Ignored when missing or not a number. */
  durationSeconds?: number
}) {
  if (skippedCalls.has(input.conversationId)) {
    return
  }

  const admin = serviceSupabase()
  if (!admin) {
    throw createError({ statusCode: 503, statusMessage: 'Interview storage is not configured.' })
  }

  const existing = await admin
    .from('interviews')
    .select('feedback')
    .eq('conversation_id', input.conversationId)
    .maybeSingle()
  if (existing.error) {
    console.error('[interviews] lookup failed:', existing.error.code)
    throw createError({ statusCode: 502, statusMessage: 'Could not store the interview.' })
  }
  if (existing.data?.feedback) {
    return
  }

  const transcript = input.transcript
  const feedback = transcript.length === 0
    ? { summary: 'The call ended before any answers were recorded.', scores: [], strengths: [], improvements: [] }
    : await scoreTranscript(asText(transcript), setupContext(input.variables))

  const workspaceId = await ownedWorkspace(admin, input.userId, text(input.variables.workspace_id))
  const seconds = Number(input.durationSeconds)
  const row: Record<string, unknown> = {
    user_id: input.userId,
    conversation_id: input.conversationId,
    role: text(input.variables.role),
    level: text(input.variables.level),
    category: text(input.variables.category),
    difficulty: text(input.variables.difficulty),
    duration: text(input.variables.duration),
    style: text(input.variables.style),
    transcript,
    feedback,
    workspace_id: workspaceId,
    duration_seconds: Number.isFinite(seconds) && seconds > 0 ? Math.min(Math.round(seconds), 4 * 60 * 60) : null,
  }
  // Columns from later migrations. If one has not been applied yet, save without it.
  const optional = ['workspace_id', 'duration_seconds']
  let saved = await admin.from('interviews').upsert(row, { onConflict: 'conversation_id' })
  for (let attempt = 0; saved.error && attempt < optional.length; attempt += 1) {
    const missing = optional.find((column) => column in row && saved.error?.message.includes(column))
    if (!missing) {
      break
    }
    delete row[missing]
    saved = await admin.from('interviews').upsert(row, { onConflict: 'conversation_id' })
  }

  if (saved.error) {
    console.error('[interviews] save failed:', saved.error.code)
    throw createError({ statusCode: 502, statusMessage: 'Could not store the interview.' })
  }
}

/**
 * Delete one of the user's interviews. Its coaching sessions go with it (on delete cascade).
 * The ElevenLabs copies of those conversations are removed too, as a best effort.
 */
export async function deleteInterview(userId: string, interviewId: string) {
  if (!uuid.test(interviewId)) {
    throw createError({ statusCode: 404, statusMessage: 'That interview was not found.' })
  }
  const admin = serviceSupabase()
  if (!admin) {
    throw createError({ statusCode: 503, statusMessage: 'Interview storage is not configured.' })
  }

  // Collect the voice conversation ids first: the coaching rows disappear with the interview.
  const coaching = await admin
    .from('coaching_sessions')
    .select('conversation_id')
    .eq('interview_id', interviewId)
    .eq('user_id', userId)
  const coachingIds = (coaching.data ?? []).map((row) => text(row.conversation_id)).filter(Boolean)

  const { data, error } = await admin
    .from('interviews')
    .delete()
    .eq('id', interviewId)
    .eq('user_id', userId)
    .select('conversation_id')
  if (error) {
    console.error('[interviews] delete failed:', error.code)
    throw createError({ statusCode: 502, statusMessage: 'Could not delete the interview.' })
  }
  if (!data?.length) {
    throw createError({ statusCode: 404, statusMessage: 'That interview was not found.' })
  }

  const conversationIds = [text(data[0]?.conversation_id), ...coachingIds]
    .filter((id) => id && !id.startsWith('local-'))
  await Promise.all(conversationIds.map(forgetConversation))
}

/** Remove a conversation from ElevenLabs. Failures are logged, not shown: the Cue copy is already gone. */
async function forgetConversation(conversationId: string) {
  const apiKey = useRuntimeConfig().elevenlabsApiKey
  if (!apiKey) {
    return
  }
  try {
    const response = await fetch(`https://api.elevenlabs.io/v1/convai/conversations/${encodeURIComponent(conversationId)}`, {
      method: 'DELETE',
      headers: { 'xi-api-key': apiKey },
    })
    if (!response.ok && response.status !== 404) {
      console.error('[elevenlabs] conversation delete failed:', response.status)
    }
  } catch {
    console.error('[elevenlabs] conversation delete failed')
  }
}

async function ownedWorkspace(admin: NonNullable<ReturnType<typeof serviceSupabase>>, userId: string, workspaceId: string) {
  if (!uuid.test(workspaceId)) {
    return null
  }
  const owned = await admin.from('workspaces').select('id').eq('id', workspaceId).eq('user_id', userId).maybeSingle()
  return owned.data?.id ?? null
}

function text(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function lines(transcript: unknown): TranscriptLine[] {
  if (!Array.isArray(transcript)) {
    return []
  }
  return transcript.flatMap((turn) => {
    if (!turn || typeof turn !== 'object') {
      return []
    }
    const role = 'role' in turn ? turn.role : ''
    const message = 'message' in turn ? text(turn.message) : ''
    if (!message || (role !== 'user' && role !== 'agent')) {
      return []
    }
    return [{ from: role === 'user' ? 'you' as const : 'interviewer' as const, text: message }]
  })
}

function asText(transcript: TranscriptLine[]) {
  return transcript
    .map((line) => `${line.from === 'you' ? 'Candidate' : 'Interviewer'}: ${line.text}`)
    .join('\n')
    .slice(0, 24000)
}

function setupContext(variables: Record<string, unknown>) {
  const setup = ['role', 'level', 'category', 'difficulty', 'duration', 'style']
    .map((key) => text(variables[key]))
    .filter(Boolean)
  const extra = [
    text(variables.target_role) ? `Target role: ${text(variables.target_role)}` : '',
    text(variables.goals) ? `Preparation goals: ${text(variables.goals)}` : '',
    text(variables.job_description) ? `Job description:\n${text(variables.job_description).slice(0, 2000)}` : '',
    text(variables.cv) ? `CV:\n${text(variables.cv).slice(0, 4000)}` : '',
  ].filter(Boolean)
  const lines = [
    setup.length ? `Interview setup: ${setup.join(', ')}.` : 'Interview setup was not recorded.',
    ...extra,
    ...categoryGuidance(variables),
  ]
  return lines.join('\n')
}

/** How the same five scores apply to salary negotiations and case interviews (PRD §14.7). */
function categoryGuidance(variables: Record<string, unknown>) {
  const category = text(variables.category)
  if (category === 'Salary negotiation') {
    const details = [
      text(variables.salary_target) ? `target range ${text(variables.salary_target)}` : '',
      text(variables.salary_offer) ? `current offer ${text(variables.salary_offer)}` : '',
      text(variables.salary_currency) ? `currency ${text(variables.salary_currency)}` : '',
      text(variables.salary_other) ? `also negotiating ${text(variables.salary_other)}` : '',
    ].filter(Boolean)
    return [
      'This was a salary negotiation practice. Apply the scores like this:',
      'Relevance: responded to what the recruiter actually said or offered. Structure: stated expectations, then reasoning, then a clear ask. Depth: handled pushback and considered the whole package. Clarity: named numbers plainly. Evidence: backed the ask with skills, impact and the candidate\'s own market research.',
      'Do not judge whether the numbers are right for the market; you have no market data. Judge how the candidate negotiated.',
      details.length ? `The candidate's details: ${details.join('; ')}.` : 'The candidate gave no numbers in advance.',
    ]
  }
  if (category === 'Case interview') {
    return [
      'This was a case interview. Apply the scores like this:',
      'Relevance: answered the question the case asked. Structure: a clear framework before diving in. Depth: the quality of analysis and maths. Clarity: easy to follow, with a signposted recommendation. Evidence: used the data the interviewer provided.',
      text(variables.case_title) ? `Case: ${text(variables.case_title)}. ${text(variables.case_prompt)}` : '',
      text(variables.case_strong_answer) ? `A strong answer would cover: ${text(variables.case_strong_answer)}` : '',
    ].filter(Boolean)
  }
  return []
}

export function isFeedback(value: unknown): value is InterviewFeedback {
  if (!value || typeof value !== 'object') {
    return false
  }
  const feedback = value as InterviewFeedback
  return typeof feedback.summary === 'string' && Array.isArray(feedback.scores)
}

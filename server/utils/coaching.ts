import type { SupabaseClient } from '@supabase/supabase-js'
import type { CoachingLine, CoachingMode, CoachingSession } from '#shared/types/coaching'
import type { InterviewFeedback, TranscriptLine } from '#shared/types/interview'
import { isFeedback } from './interviews'
import { coachingTakeaways } from './xai'

/** Voice coaching sessions are capped at 10 minutes (PRD §14.2). */
export const maxVoiceSeconds = 600
/** A voice session shorter than this (a dropped call, a misclick) does not use up the interview's voice session. */
const countedVoiceSeconds = 60
/** Text sessions stop accepting messages after this many lines. */
export const maxTextLines = 60

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

type Admin = SupabaseClient

interface CoachableInterview {
  id: string
  role: string
  level: string
  category: string
  difficulty: string
  style: string
  transcript: TranscriptLine[]
  feedback: InterviewFeedback
  workspaceId: string | null
  createdAt: string
}

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && uuid.test(value)
}

export function requireAdmin(): Admin {
  const admin = serviceSupabase()
  if (!admin) {
    throw createError({ statusCode: 503, statusMessage: 'Coaching is not configured.' })
  }
  return admin
}

/** The interview, if this user owns it and it has a score. Otherwise a 404 or 409. */
export async function coachableInterview(admin: Admin, userId: string, interviewId: string): Promise<CoachableInterview> {
  if (!isUuid(interviewId)) {
    throw createError({ statusCode: 404, statusMessage: 'That interview was not found.' })
  }
  const { data, error } = await admin
    .from('interviews')
    .select('*')
    .eq('id', interviewId)
    .eq('user_id', userId)
    .maybeSingle()
  if (error) {
    console.error('[coaching] interview lookup failed:', error.code)
    throw createError({ statusCode: 502, statusMessage: 'Could not load that interview.' })
  }
  if (!data) {
    throw createError({ statusCode: 404, statusMessage: 'That interview was not found.' })
  }
  if (!isFeedback(data.feedback) || data.feedback.scores.length === 0) {
    throw createError({ statusCode: 409, statusMessage: 'Coaching opens once an interview has been scored.' })
  }
  return {
    id: data.id,
    role: text(data.role),
    level: text(data.level),
    category: text(data.category),
    difficulty: text(data.difficulty),
    style: text(data.style),
    transcript: interviewLines(data.transcript),
    feedback: data.feedback,
    workspaceId: isUuid(data.workspace_id) ? data.workspace_id : null,
    createdAt: text(data.created_at),
  }
}

/** True when this interview already has a voice coaching session that counts against the limit. */
export async function voiceSessionUsed(admin: Admin, interviewId: string) {
  const { count, error } = await admin
    .from('coaching_sessions')
    .select('id', { count: 'exact', head: true })
    .eq('interview_id', interviewId)
    .eq('mode', 'voice')
    .gte('duration_seconds', countedVoiceSeconds)
  if (error) {
    console.error('[coaching] session count failed:', error.code)
    throw createError({ statusCode: 502, statusMessage: 'Could not check your coaching sessions.' })
  }
  return (count ?? 0) > 0
}

/** Everything the coach knows about the interview, as named strings for the voice agent. */
export async function coachVariables(admin: Admin, userId: string, interview: CoachableInterview) {
  const background = await candidateBackground(admin, userId, interview.workspaceId)
  const { feedback } = interview
  return {
    session_kind: 'coaching',
    user_id: userId,
    interview_id: interview.id,
    first_name: background.firstName,
    role: interview.role,
    level: interview.level,
    category: interview.category,
    difficulty: interview.difficulty,
    style: interview.style,
    interview_transcript: transcriptText(interview.transcript, 12000),
    feedback_summary: feedback.summary,
    scores: feedback.scores.map((score) => `${score.name}: ${score.value}/5. ${score.note}`).join('\n'),
    strengths: feedback.strengths.join('\n'),
    improvements: feedback.improvements.join('\n'),
    job_description: background.jobDescription.slice(0, 2000),
    cv: background.cv.slice(0, 2000),
  }
}

/** The same context as plain text, for the text coach. */
export function coachContext(variables: Awaited<ReturnType<typeof coachVariables>>) {
  return [
    `Candidate first name: ${variables.first_name || 'not given'}`,
    `Interview setup: ${[variables.role, variables.level, variables.category, variables.difficulty, variables.style].filter(Boolean).join(', ')}`,
    `Assessment summary: ${variables.feedback_summary}`,
    `Scores (1 to 5):\n${variables.scores}`,
    variables.strengths ? `Strengths:\n${variables.strengths}` : '',
    variables.improvements ? `To work on:\n${variables.improvements}` : '',
    variables.job_description ? `Job description:\n${variables.job_description}` : '',
    variables.cv ? `CV:\n${variables.cv}` : '',
    `Interview transcript:\n${variables.interview_transcript}`,
  ].filter(Boolean).join('\n\n')
}

/**
 * Save a finished coaching session and work out its takeaways.
 * Safe to call twice for the same voice conversation (browser save, then webhook).
 */
export async function storeCoaching(input: {
  userId: string
  interviewId: string
  conversationId: string | null
  mode: CoachingMode
  transcript: CoachingLine[]
  durationSeconds: number
}) {
  const admin = requireAdmin()
  await coachableInterview(admin, input.userId, input.interviewId)

  if (input.conversationId) {
    const existing = await admin
      .from('coaching_sessions')
      .select('id')
      .eq('conversation_id', input.conversationId)
      .maybeSingle()
    if (existing.error) {
      console.error('[coaching] lookup failed:', existing.error.code)
      throw createError({ statusCode: 502, statusMessage: 'Could not save the coaching session.' })
    }
    if (existing.data) {
      return
    }
  }

  const spoke = input.transcript.some((line) => line.from === 'you')
  let takeaways: string[] = []
  if (spoke) {
    try {
      takeaways = await coachingTakeaways(input.transcript)
    } catch {
      // The conversation is still worth keeping without takeaways.
      console.error('[coaching] takeaways failed')
    }
  }

  const row = {
    user_id: input.userId,
    interview_id: input.interviewId,
    conversation_id: input.conversationId,
    mode: input.mode,
    transcript: input.transcript,
    takeaways,
    duration_seconds: Math.max(0, Math.min(Math.round(input.durationSeconds) || 0, 60 * 60)),
  }
  const saved = input.conversationId
    ? await admin.from('coaching_sessions').upsert(row, { onConflict: 'conversation_id', ignoreDuplicates: true })
    : await admin.from('coaching_sessions').insert(row)
  if (saved.error) {
    console.error('[coaching] save failed:', saved.error.code)
    throw createError({ statusCode: 502, statusMessage: 'Could not save the coaching session.' })
  }
}

/** Webhook fallback for a voice coaching session the browser did not save. */
export async function recordCoachingTranscription(data: {
  conversation_id?: string
  transcript?: unknown[]
  metadata?: { call_duration_secs?: unknown }
  conversation_initiation_client_data?: { dynamic_variables?: Record<string, unknown> }
} | undefined) {
  const variables = data?.conversation_initiation_client_data?.dynamic_variables ?? {}
  const conversationId = text(data?.conversation_id)
  const userId = text(variables.user_id)
  const interviewId = text(variables.interview_id)
  if (!conversationId || !isUuid(userId) || !isUuid(interviewId)) {
    console.error('[coaching] webhook transcript has no interview to attach it to')
    return
  }
  const transcript = (Array.isArray(data?.transcript) ? data.transcript : []).flatMap((turn): CoachingLine[] => {
    if (!turn || typeof turn !== 'object') {
      return []
    }
    const role = 'role' in turn ? turn.role : ''
    const message = 'message' in turn ? text(turn.message) : ''
    if (!message || (role !== 'user' && role !== 'agent')) {
      return []
    }
    return [{ from: role === 'user' ? 'you' : 'coach', text: message.slice(0, 2000) }]
  })
  await storeCoaching({
    userId,
    interviewId,
    conversationId,
    mode: 'voice',
    transcript: transcript.slice(-80),
    durationSeconds: Number(data?.metadata?.call_duration_secs) || 0,
  })
}

/** Coaching sessions for this user, oldest first, optionally for one interview. */
export async function listCoaching(supabase: SupabaseClient, userId: string, interviewId?: string): Promise<CoachingSession[]> {
  // All columns, so sessions still load before completed_takeaways is migrated.
  let query = supabase
    .from('coaching_sessions')
    .select('*')
    .eq('user_id', userId)
  if (interviewId) {
    query = query.eq('interview_id', interviewId)
  }
  const { data, error } = await query.order('created_at', { ascending: true }).limit(500)
  if (error) {
    // Before the migration runs, history should still load without coaching.
    if (error.code === '42P01' || error.message.includes('coaching_sessions')) {
      return []
    }
    console.error('[coaching] list failed:', error.code)
    throw createError({ statusCode: 500, statusMessage: 'Could not load coaching sessions.' })
  }
  return (data ?? []).map((row) => {
    const takeaways = stringList(row.takeaways)
    return {
      id: row.id,
      interviewId: row.interview_id,
      mode: row.mode === 'text' ? 'text' : 'voice',
      transcript: coachingLines(row.transcript),
      takeaways,
      completedTakeaways: positions(row.completed_takeaways, takeaways.length),
      durationSeconds: Number(row.duration_seconds) || 0,
      createdAt: row.created_at,
    }
  })
}

/** Tick a takeaway off, or untick it. Returns the updated list of done positions. */
export async function setTakeawayDone(userId: string, sessionId: string, index: number, done: boolean) {
  if (!isUuid(sessionId)) {
    throw createError({ statusCode: 404, statusMessage: 'That coaching session was not found.' })
  }
  const admin = requireAdmin()
  const { data, error } = await admin
    .from('coaching_sessions')
    .select('*')
    .eq('id', sessionId)
    .eq('user_id', userId)
    .maybeSingle()
  if (error || !data) {
    if (error) console.error('[coaching] takeaway lookup failed:', error.code)
    throw createError({ statusCode: 404, statusMessage: 'That coaching session was not found.' })
  }
  const count = stringList(data.takeaways).length
  if (!Number.isInteger(index) || index < 0 || index >= count) {
    throw createError({ statusCode: 422, statusMessage: 'That takeaway was not found.' })
  }

  const current = new Set(positions(data.completed_takeaways, count))
  if (done) current.add(index)
  else current.delete(index)
  const next = [...current].sort((a, b) => a - b)

  const saved = await admin.from('coaching_sessions').update({ completed_takeaways: next }).eq('id', sessionId).eq('user_id', userId)
  if (saved.error) {
    console.error('[coaching] takeaway update failed:', saved.error.code)
    const pending = saved.error.message.includes('completed_takeaways')
    throw createError({
      statusCode: pending ? 503 : 502,
      statusMessage: pending ? 'Ticking off takeaways needs the latest database update.' : 'Could not update that takeaway.',
    })
  }
  return next
}

function stringList(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function positions(value: unknown, count: number) {
  return Array.isArray(value)
    ? [...new Set(value.filter((item): item is number => Number.isInteger(item) && item >= 0 && item < count))]
    : []
}

/** Lines sent by the browser, cleaned and capped. */
export function coachingLines(value: unknown, max = 80): CoachingLine[] {
  if (!Array.isArray(value)) {
    return []
  }
  return value.flatMap((line): CoachingLine[] => {
    if (!line || typeof line !== 'object') {
      return []
    }
    const from = 'from' in line ? line.from : ''
    const message = 'text' in line && typeof line.text === 'string' ? line.text.trim().slice(0, 2000) : ''
    if (!message || (from !== 'you' && from !== 'coach')) {
      return []
    }
    return [{ from, text: message }]
  }).slice(-max)
}

async function candidateBackground(admin: Admin, userId: string, workspaceId: string | null) {
  const [profile, workspace] = await Promise.all([
    admin.from('profiles').select('*').eq('id', userId).maybeSingle(),
    workspaceId
      ? admin.from('workspaces').select('*').eq('id', workspaceId).eq('user_id', userId).maybeSingle()
      : Promise.resolve({ data: null }),
  ])
  const p = (profile.data ?? {}) as Record<string, unknown>
  const w = (workspace.data ?? {}) as Record<string, unknown>
  return {
    firstName: text(p.first_name),
    jobDescription: text(w.job_description) || text(p.job_description),
    cv: text(w.cv_text) || text(p.cv_text),
  }
}

function interviewLines(value: unknown): TranscriptLine[] {
  if (!Array.isArray(value)) {
    return []
  }
  return value.flatMap((line): TranscriptLine[] => {
    if (!line || typeof line !== 'object') {
      return []
    }
    const from = 'from' in line ? line.from : ''
    const message = 'text' in line && typeof line.text === 'string' ? line.text : ''
    if (!message || (from !== 'you' && from !== 'interviewer')) {
      return []
    }
    return [{ from, text: message }]
  })
}

/** The transcript as text. When it is too long, keep the start and the end, where context and the close live. */
function transcriptText(transcript: TranscriptLine[], max: number) {
  const full = transcript
    .map((line) => `${line.from === 'you' ? 'Candidate' : 'Interviewer'}: ${line.text}`)
    .join('\n')
  if (full.length <= max) {
    return full
  }
  const half = Math.floor((max - 40) / 2)
  return `${full.slice(0, half)}\n[… middle of the interview shortened …]\n${full.slice(-half)}`
}

function text(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

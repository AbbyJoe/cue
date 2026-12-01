import type { SupabaseClient } from '@supabase/supabase-js'
import type { TranscriptLine } from '#shared/types/interview'
import { warmupQuestions } from './xai'

/** Warm-ups are short: five minutes, three questions (PRD §14.6). */
export const warmupSeconds = 300

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const fallbackQuestions = [
  'Tell me a little about yourself and what brings you to this role.',
  'Walk me through a piece of work you are proud of and your part in it.',
  'Why does this role appeal to you right now?',
]

/**
 * What the warm-up needs: three questions and the workspace context.
 * Questions draw on recent areas to work on and the job description, with safe fallbacks.
 */
export async function planWarmup(admin: SupabaseClient, userId: string, workspaceId: string | null) {
  const [profile, workspace, recent] = await Promise.all([
    admin.from('profiles').select('*').eq('id', userId).maybeSingle(),
    workspaceId
      ? admin.from('workspaces').select('*').eq('id', workspaceId).eq('user_id', userId).maybeSingle()
      : Promise.resolve({ data: null }),
    (workspaceId
      ? admin.from('interviews').select('feedback').eq('user_id', userId).eq('workspace_id', workspaceId)
      : admin.from('interviews').select('feedback').eq('user_id', userId).is('workspace_id', null))
      .order('created_at', { ascending: false })
      .limit(3),
  ])
  const p = (profile.data ?? {}) as Record<string, unknown>
  const w = (workspace.data ?? null) as Record<string, unknown> | null
  const improvements = (recent.data ?? [])
    .flatMap((row) => Array.isArray(row.feedback?.improvements) ? row.feedback.improvements : [])
    .filter((item): item is string => typeof item === 'string')
    .slice(0, 4)

  const plan = {
    workspaceId: w ? String(w.id) : null,
    workspaceName: w ? text(w.name) : '',
    firstName: text(p.first_name),
    role: text(w?.role) || text(p.specialisation),
    level: text(w?.level) || text(p.level),
    targetRole: text(w?.name) || text(p.target_role),
    goals: text(w?.goals) || text(p.goals),
    jobDescription: (text(w?.job_description) || text(p.job_description)).slice(0, 2000),
    questions: fallbackQuestions,
  }

  try {
    plan.questions = await warmupQuestions([
      `Role: ${plan.targetRole || plan.role}, ${plan.level} level.`,
      improvements.length ? `Areas to work on from recent practice:\n- ${improvements.join('\n- ')}` : '',
      plan.jobDescription ? `Job description:\n${plan.jobDescription}` : '',
    ].filter(Boolean).join('\n\n'))
  } catch {
    // The fallback questions still make a useful warm-up.
  }
  return plan
}

/** Save a finished warm-up (or later, a retry or drill). Safe to call twice for one conversation. */
export async function storeAttempt(input: {
  userId: string
  source: 'warmup'
  conversationId: string
  workspaceId: string | null
  questions: string[]
  transcript: TranscriptLine[]
  durationSeconds: number
}) {
  const admin = serviceSupabase()
  if (!admin) {
    throw createError({ statusCode: 503, statusMessage: 'Practice storage is not configured.' })
  }

  let workspaceId: string | null = null
  if (input.workspaceId && uuid.test(input.workspaceId)) {
    const owned = await admin.from('workspaces').select('id').eq('id', input.workspaceId).eq('user_id', input.userId).maybeSingle()
    workspaceId = owned.data?.id ?? null
  }

  const saved = await admin.from('answer_attempts').upsert({
    user_id: input.userId,
    source: input.source,
    workspace_id: workspaceId,
    question: input.questions.join('\n').slice(0, 1000),
    category: 'Warm-up',
    difficulty: 'Guided',
    conversation_id: input.conversationId,
    transcript: input.transcript,
    feedback: null,
    duration_seconds: Math.max(0, Math.min(Math.round(input.durationSeconds) || 0, warmupSeconds + 120)),
  }, { onConflict: 'conversation_id', ignoreDuplicates: true })

  if (saved.error) {
    console.error('[attempts] save failed:', saved.error.code)
    throw createError({ statusCode: 502, statusMessage: 'Could not save the warm-up.' })
  }
}

/** Webhook fallback for a warm-up the browser did not save. */
export async function recordWarmupTranscription(data: {
  conversation_id?: string
  transcript?: unknown[]
  metadata?: { call_duration_secs?: unknown }
  conversation_initiation_client_data?: { dynamic_variables?: Record<string, unknown> }
} | undefined) {
  const variables = data?.conversation_initiation_client_data?.dynamic_variables ?? {}
  const conversationId = text(data?.conversation_id)
  const userId = text(variables.user_id)
  if (!conversationId || !uuid.test(userId)) {
    console.error('[attempts] warm-up transcript has no account to attach it to')
    return
  }
  const transcript = (Array.isArray(data?.transcript) ? data.transcript : []).flatMap((turn): TranscriptLine[] => {
    if (!turn || typeof turn !== 'object') return []
    const role = 'role' in turn ? turn.role : ''
    const message = 'message' in turn ? text(turn.message) : ''
    if (!message || (role !== 'user' && role !== 'agent')) return []
    return [{ from: role === 'user' ? 'you' : 'interviewer', text: message.slice(0, 2000) }]
  })
  if (!transcript.some((line) => line.from === 'you')) {
    return
  }
  await storeAttempt({
    userId,
    source: 'warmup',
    conversationId,
    workspaceId: text(variables.workspace_id) || null,
    questions: text(variables.warmup_questions).split('\n').map((line) => line.replace(/^\d+\.\s*/, '')).filter(Boolean),
    transcript: transcript.slice(-60),
    durationSeconds: Number(data?.metadata?.call_duration_secs) || 0,
  })
}

function text(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

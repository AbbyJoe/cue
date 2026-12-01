import type { TranscriptLine } from '#shared/types/interview'
import { storeAttempt } from '../../../utils/attempts'

const conversationIdPattern = /^[A-Za-z0-9_-]{8,80}$/

/**
 * POST /api/v1/attempts
 * Save a finished warm-up. Retries and drills (PRD §14.4, §14.5) will use this route too.
 */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const body = await readBody(event)
  if (body?.source !== 'warmup') {
    throw createError({ statusCode: 422, statusMessage: 'Only warm-ups can be saved for now.' })
  }
  const conversationId = typeof body?.conversationId === 'string' ? body.conversationId : ''
  if (!conversationIdPattern.test(conversationId)) {
    throw createError({ statusCode: 422, statusMessage: 'That warm-up could not be saved.' })
  }

  const transcript = lines(body?.transcript)
  if (!transcript.some((line) => line.from === 'you')) {
    return { saved: false }
  }
  const questions = Array.isArray(body?.questions)
    ? body.questions.filter((item: unknown): item is string => typeof item === 'string').map((item: string) => item.slice(0, 200)).slice(0, 3)
    : []

  await storeAttempt({
    userId: user.id,
    source: 'warmup',
    conversationId,
    workspaceId: typeof body?.workspaceId === 'string' ? body.workspaceId : null,
    questions,
    transcript,
    durationSeconds: Number(body?.elapsed) || 0,
  })
  return { saved: true }
})

function lines(value: unknown): TranscriptLine[] {
  if (!Array.isArray(value)) {
    return []
  }
  return value.flatMap((line): TranscriptLine[] => {
    if (!line || typeof line !== 'object') return []
    const from = 'from' in line ? line.from : ''
    const message = 'text' in line && typeof line.text === 'string' ? line.text.trim().slice(0, 2000) : ''
    if (!message || (from !== 'you' && from !== 'interviewer')) return []
    return [{ from, text: message }]
  }).slice(-60)
}

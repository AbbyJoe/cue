import { coachingLines, isUuid, maxVoiceSeconds, storeCoaching } from '../../../utils/coaching'

const conversationIdPattern = /^[A-Za-z0-9_-]{8,80}$/

/**
 * POST /api/v1/coaching
 * Save a coaching session the candidate just finished, voice or text.
 * For voice, the ElevenLabs webhook may arrive later; the first save wins.
 */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const body = await readBody(event)
  const mode = body?.mode === 'text' ? 'text' : 'voice'
  const interviewId = body?.interviewId
  if (!isUuid(interviewId)) {
    throw createError({ statusCode: 422, statusMessage: 'That coaching session could not be saved.' })
  }

  let conversationId: string | null = null
  if (mode === 'voice') {
    const sent = typeof body?.conversationId === 'string' ? body.conversationId : ''
    if (!sent || !conversationIdPattern.test(sent)) {
      throw createError({ statusCode: 422, statusMessage: 'That coaching session could not be saved.' })
    }
    conversationId = sent
  }

  const transcript = coachingLines(body?.transcript)
  if (!transcript.some((line) => line.from === 'you')) {
    return { saved: false }
  }

  const elapsed = Number(body?.elapsed) || 0
  await storeCoaching({
    userId: user.id,
    interviewId,
    conversationId,
    mode,
    transcript,
    durationSeconds: mode === 'voice' ? Math.min(elapsed, maxVoiceSeconds + 30) : elapsed,
  })
  return { saved: true }
})

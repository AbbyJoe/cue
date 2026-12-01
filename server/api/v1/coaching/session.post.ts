import type { CoachingVoiceSession } from '#shared/types/coaching'
import { coachVariables, coachableInterview, maxVoiceSeconds, requireAdmin, voiceSessionUsed } from '../../../utils/coaching'

/**
 * POST /api/v1/coaching/session
 * A short-lived token for a voice coaching session about one scored interview.
 * The coach's context is built here from the saved interview, not sent by the browser.
 */
export default defineEventHandler(async (event): Promise<CoachingVoiceSession> => {
  const user = await requireUser(event)
  const body = await readBody(event)

  const { elevenlabsApiKey, elevenlabsCoachAgentId } = useRuntimeConfig(event)
  if (!elevenlabsApiKey || !elevenlabsCoachAgentId) {
    throw createError({ statusCode: 503, statusMessage: 'Voice coaching is not configured.' })
  }

  const admin = requireAdmin()
  const interview = await coachableInterview(admin, user.id, body?.interviewId)
  if (await voiceSessionUsed(admin, interview.id)) {
    throw createError({ statusCode: 429, statusMessage: 'You have used the voice coaching session for this interview. You can still chat with the coach in text.' })
  }

  const response = await fetch(
    `https://api.elevenlabs.io/v1/convai/conversation/token?agent_id=${encodeURIComponent(elevenlabsCoachAgentId)}`,
    { headers: { 'xi-api-key': elevenlabsApiKey } },
  )
  if (!response.ok) {
    console.error('[elevenlabs] coach token request failed:', response.status)
    throw createError({ statusCode: 502, statusMessage: 'Could not start the coaching session.' })
  }
  const token = (await response.json() as { token?: string }).token
  if (!token) {
    throw createError({ statusCode: 502, statusMessage: 'Could not start the coaching session.' })
  }

  return {
    token,
    dynamicVariables: await coachVariables(admin, user.id, interview),
    maxSeconds: maxVoiceSeconds,
  }
})

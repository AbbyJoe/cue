import type { CoachingContext } from '#shared/types/coaching'
import { coachableInterview, requireAdmin, voiceSessionUsed } from '../../../utils/coaching'

/** GET /api/v1/coaching/context?interviewId=: the interview being coached, and whether voice is still available. */
export default defineEventHandler(async (event): Promise<CoachingContext> => {
  const user = await requireUser(event)
  const admin = requireAdmin()
  const interview = await coachableInterview(admin, user.id, getQuery(event).interviewId as string)
  const voiceConfigured = Boolean(useRuntimeConfig(event).elevenlabsCoachAgentId)
  return {
    interviewId: interview.id,
    role: interview.role,
    level: interview.level,
    category: interview.category,
    createdAt: interview.createdAt,
    summary: interview.feedback.summary,
    scores: interview.feedback.scores,
    improvements: interview.feedback.improvements,
    voiceAvailable: voiceConfigured && !(await voiceSessionUsed(admin, interview.id)),
  }
})

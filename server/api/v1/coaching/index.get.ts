import { isUuid, listCoaching } from '../../../utils/coaching'

/** GET /api/v1/coaching?interviewId=: the signed-in user's coaching sessions, oldest first. */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const interviewId = getQuery(event).interviewId
  return listCoaching(serverSupabase(event), user.id, isUuid(interviewId) ? interviewId : undefined)
})

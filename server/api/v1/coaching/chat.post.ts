import { coachContext, coachVariables, coachableInterview, coachingLines, maxTextLines, requireAdmin } from '../../../utils/coaching'
import { coachReply } from '../../../utils/xai'

/**
 * POST /api/v1/coaching/chat
 * The coach's next message in a text session. Send the conversation so far; an empty one returns the opening.
 */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const body = await readBody(event)
  const history = coachingLines(body?.messages, maxTextLines + 1)
  if (history.length >= maxTextLines) {
    throw createError({ statusCode: 429, statusMessage: 'This conversation is at its limit. End it to save your takeaways, then start a new one.' })
  }
  if (history.length > 0 && history.at(-1)?.from !== 'you') {
    throw createError({ statusCode: 422, statusMessage: 'Send a message to continue.' })
  }

  const admin = requireAdmin()
  const interview = await coachableInterview(admin, user.id, body?.interviewId)
  const context = coachContext(await coachVariables(admin, user.id, interview))
  try {
    return { reply: await coachReply(context, history) }
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'The coach could not reply. Try again in a moment.' })
  }
})

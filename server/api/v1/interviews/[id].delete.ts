import { deleteInterview } from '../../../utils/interviews'

/** DELETE /api/v1/interviews/:id. Removes the interview, its coaching sessions and the ElevenLabs recordings. */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  await deleteInterview(user.id, getRouterParam(event, 'id') ?? '')
  return { deleted: true }
})

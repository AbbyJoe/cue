import { setTakeawayDone } from '../../../utils/coaching'

/** PATCH /api/v1/coaching/:id with { index, done }: tick a takeaway off, or untick it. */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const body = await readBody(event)
  const completedTakeaways = await setTakeawayDone(
    user.id,
    getRouterParam(event, 'id') ?? '',
    Number(body?.index),
    body?.done === true,
  )
  return { completedTakeaways }
})

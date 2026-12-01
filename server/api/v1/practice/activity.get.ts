/**
 * GET /api/v1/practice/activity
 * When the candidate practised, across every workspace: scored interviews, coaching sessions and warm-ups.
 * The browser groups these into days in its own time zone for the weekly goal (PRD §14.6).
 */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const supabase = serverSupabase(event)
  // Roughly a year, enough for the weeks-in-a-row count.
  const since = new Date(Date.now() - 370 * 24 * 60 * 60 * 1000).toISOString()

  const [interviews, coaching, attempts] = await Promise.all([
    supabase.from('interviews').select('created_at, feedback').eq('user_id', user.id).gte('created_at', since),
    supabase.from('coaching_sessions').select('created_at').eq('user_id', user.id).gte('created_at', since),
    supabase.from('answer_attempts').select('created_at, source').eq('user_id', user.id).gte('created_at', since),
  ])
  if (interviews.error) {
    console.error('[practice] activity failed:', interviews.error.code)
    throw createError({ statusCode: 500, statusMessage: 'Could not load your practice activity.' })
  }

  // Tables from later migrations may not exist yet; they simply add nothing.
  const scored = (interviews.data ?? []).filter((row) => Array.isArray(row.feedback?.scores) && row.feedback.scores.length > 0)
  return [
    ...scored.map((row) => ({ at: row.created_at as string, kind: 'interview' as const })),
    ...(coaching.error ? [] : coaching.data ?? []).map((row) => ({ at: row.created_at as string, kind: 'coaching' as const })),
    ...(attempts.error ? [] : attempts.data ?? []).map((row) => ({ at: row.created_at as string, kind: row.source === 'warmup' ? 'warmup' as const : 'practice' as const })),
  ]
})

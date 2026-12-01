interface Activity {
  at: string
  kind: 'interview' | 'coaching' | 'warmup' | 'practice'
}

/** Local calendar day, e.g. "2026-12-01", in the browser's time zone. */
function dayKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

/** Monday of the week containing this date, at local midnight. */
function weekStart(date: Date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
  return start
}

/**
 * The weekly practice goal (PRD §14.6): days practised this week, Monday to Sunday,
 * and how many weeks in a row the goal was met. Days follow the browser's time zone.
 * Missing a week never warns or penalises; the count simply starts again.
 */
export function usePracticeGoal() {
  const { load: loadProfile } = useProfile()
  const activity = ref<Activity[]>([])
  const goal = ref(3)
  const pending = ref(true)

  async function load() {
    try {
      const [profile, rows] = await Promise.all([
        loadProfile(),
        $fetch<Activity[]>('/api/v1/practice/activity'),
      ])
      goal.value = profile.weeklyGoal ?? 3
      activity.value = rows
    } catch {
      // The card falls back to an empty week.
    } finally {
      pending.value = false
    }
  }

  const practisedDays = computed(() => new Set(activity.value.map((item: Activity) => dayKey(new Date(item.at)))))

  /** Monday to Sunday of the current week, with whether each day had practice. */
  const week = computed(() => {
    const start = weekStart(new Date())
    const today = dayKey(new Date())
    return Array.from({ length: 7 }, (_, offset) => {
      const date = new Date(start)
      date.setDate(start.getDate() + offset)
      const key = dayKey(date)
      return {
        key,
        label: date.toLocaleDateString(undefined, { weekday: 'narrow' }),
        name: date.toLocaleDateString(undefined, { weekday: 'long' }),
        practised: practisedDays.value.has(key),
        today: key === today,
        future: key > today,
      }
    })
  })

  const daysThisWeek = computed(() => week.value.filter((day) => day.practised).length)
  const goalMet = computed(() => daysThisWeek.value >= goal.value)

  /** Weeks in a row the goal was met. This week counts once it is met; until then the run up to last week stands. */
  const streak = computed(() => {
    const perWeek = new Map<string, number>()
    for (const key of practisedDays.value) {
      const [year, month, day] = key.split('-').map(Number)
      const week = dayKey(weekStart(new Date(year!, month! - 1, day!)))
      perWeek.set(week, (perWeek.get(week) ?? 0) + 1)
    }
    const cursor = weekStart(new Date())
    if (!goalMet.value) {
      cursor.setDate(cursor.getDate() - 7)
    }
    let count = 0
    while ((perWeek.get(dayKey(cursor)) ?? 0) >= goal.value) {
      count += 1
      cursor.setDate(cursor.getDate() - 7)
    }
    return count
  })

  return { goal, week, daysThisWeek, goalMet, streak, pending, load }
}

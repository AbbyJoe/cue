<template>
  <PageLoading v-if="pending" />
  <section v-else class="mx-auto max-w-6xl">
    <PageHeader
      title="Improvement over time"
      :description="active ? `Repeated attempts in ${active.name}.` : 'Repeated attempts outside a workspace.'"
    />

    <p v-if="error" class="mt-8 text-sm text-danger">
      {{ error }}
    </p>
    <div v-else-if="scored.length === 0" class="mt-8">
      <EmptyState
        icon="Chart2"
        title="Nothing to compare yet"
        description="Progress comes from repeating the same kind of interview and reading the evidence. It will not average unrelated scores."
      >
        <Button to="/dashboard/practise">
          Start a session
        </Button>
      </EmptyState>
    </div>
    <div v-else class="mt-8 grid gap-4">
      <!-- Filters: one row, scoping everything below. -->
      <div class="grid gap-3 sm:grid-cols-[repeat(2,minmax(0,14rem))]">
        <Select id="filter-category" v-model="category" label="Category" :options="categoryOptions" />
        <Select id="filter-difficulty" v-model="difficulty" label="Difficulty" :options="difficultyOptions" />
      </div>

      <div class="grid gap-3 sm:grid-cols-3">
        <article class="card p-5">
          <p class="text-xs text-ink-faint">Sessions</p>
          <p class="mt-2 text-2xl font-semibold tabular-nums">{{ filtered.length }}</p>
        </article>
        <article class="card p-5">
          <p class="text-xs text-ink-faint">Last 7 days</p>
          <p class="mt-2 text-2xl font-semibold tabular-nums">{{ thisWeek }}</p>
        </article>
        <article class="card p-5">
          <p class="text-xs text-ink-faint">Focus next</p>
          <p class="mt-2 text-base font-semibold">{{ focus?.name ?? 'Keep practising' }}</p>
          <NuxtLink v-if="focusLesson" :to="`/dashboard/learning/${focusLesson.slug}`" class="mt-2 inline-flex text-sm font-medium text-accent hover:text-ink">
            {{ focusLesson.title }}
          </NuxtLink>
        </article>
      </div>

      <p v-if="filtered.length === 0" class="card px-5 py-4 text-sm text-ink-soft">
        No scored sessions match these filters.
      </p>
      <template v-else>
        <!-- Trend: one measure at a time, on one 1–5 axis. -->
        <article class="card p-6">
          <header class="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 class="text-base font-semibold">{{ dimension === 'Overall' ? 'Overall score' : dimension }}, session by session</h2>
              <p class="mt-0.5 text-[13px] text-ink-faint">{{ trendNote }}</p>
            </div>
            <div class="flex flex-wrap gap-1 rounded-full border border-line bg-sunken p-1" role="radiogroup" aria-label="Score to show">
              <button
                v-for="option in dimensions"
                :key="option"
                type="button"
                role="radio"
                :aria-checked="dimension === option"
                class="h-7 rounded-full px-3 text-[13px] font-medium transition-colors"
                :class="dimension === option ? 'bg-surface text-ink shadow-xs ring-1 ring-line' : 'text-ink-soft hover:text-ink'"
                @click="dimension = option"
              >
                {{ option }}
              </button>
            </div>
          </header>
          <div class="mt-6">
            <ScoreTrend :points="trend" :title="dimension === 'Overall' ? 'Overall score' : dimension" />
          </div>
        </article>

        <!-- Breakdown by difficulty: average overall score, one thin bar each. -->
        <article class="card p-6">
          <h2 class="text-base font-semibold">By difficulty</h2>
          <p class="mt-0.5 text-[13px] text-ink-faint">Average overall score at each difficulty.</p>
          <ul class="mt-5 grid gap-4">
            <li v-for="row in byDifficulty" :key="row.label" class="grid grid-cols-[6.5rem_minmax(0,1fr)_auto] items-center gap-4">
              <span class="text-[13px] text-ink-soft">{{ row.label }}</span>
              <span class="h-2 overflow-hidden rounded-full bg-subtle">
                <span v-if="row.average != null" class="block h-full rounded-r-[4px] bg-accent" :style="{ width: `${row.average * 20}%` }" />
              </span>
              <span class="w-24 text-right text-[13px] tabular-nums">
                <template v-if="row.average != null">
                  <span class="font-medium">{{ row.average.toFixed(1) }}/5</span>
                  <span class="text-ink-faint"> · {{ row.count }}</span>
                </template>
                <span v-else class="text-ink-faint">No sessions</span>
              </span>
            </li>
          </ul>
        </article>

        <article v-for="group in groups" :key="group.category" class="card p-6">
          <header class="flex flex-wrap items-baseline justify-between gap-2">
            <h2 class="text-base font-semibold">{{ group.category || 'Interview' }}</h2>
            <p class="text-xs text-ink-soft">{{ group.count }} {{ group.count === 1 ? 'session' : 'sessions' }}</p>
          </header>
          <ul class="mt-5 grid gap-4 sm:grid-cols-2">
            <li v-for="score in group.scores" :key="score.name">
              <div class="flex items-baseline justify-between text-xs">
                <span class="text-ink-soft">{{ score.name }}</span>
                <span class="font-medium tabular-nums">{{ score.label }}</span>
              </div>
              <div class="mt-1.5 h-1 overflow-hidden rounded-full bg-subtle">
                <span class="block h-full rounded-full bg-accent" :style="{ width: score.width }" />
              </div>
            </li>
          </ul>
          <p v-if="group.change" class="mt-4 text-sm text-ink-soft">
            {{ group.change }}
          </p>
        </article>
      </template>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { InterviewRecord } from '#shared/types/interview'
import { averageScore, lessonFor, rubric, weakestScore } from '~/utils/coaching'
import { difficulties } from '~/utils/interview'

definePageMeta({ layout: 'app' })
useHead({ title: 'Progress' })

const { active } = useWorkspaces()
const { interviews, pending, error, load } = useInterviews()

const all = 'all'
const category = ref(all)
const difficulty = ref(all)
const dimensions = ['Overall', ...rubric.map((item) => item.name)]
const dimension = ref('Overall')

const scored = computed(() => interviews.value.filter((interview: InterviewRecord) => interview.feedback?.scores.length))

const categoryOptions = computed(() => [
  { label: 'All categories', value: all },
  ...[...new Set(scored.value.map((interview: InterviewRecord) => interview.category).filter(Boolean))]
    .sort()
    .map((label) => ({ label, value: label })),
])
const difficultyOptions = [
  { label: 'All difficulties', value: all },
  ...difficulties.map((option) => ({ label: option.label, value: option.label })),
]

/** Scored interviews matching the filters, newest first (the order the API returns). */
const filtered = computed(() => scored.value.filter((interview: InterviewRecord) =>
  (category.value === all || interview.category === category.value)
  && (difficulty.value === all || interview.difficulty === difficulty.value)))

const thisWeek = computed(() => filtered.value.filter((interview: InterviewRecord) => Date.now() - new Date(interview.createdAt).getTime() < 7 * 24 * 60 * 60 * 1000).length)
const focus = computed(() => weakestScore(filtered.value))
const focusLesson = computed(() => focus.value ? lessonFor(focus.value.name) : null)

function overall(interview: InterviewRecord) {
  const scores = interview.feedback?.scores ?? []
  if (scores.length === 0) {
    return null
  }
  return scores.reduce((total: number, score: { value: number }) => total + score.value, 0) / scores.length
}

function valueOf(interview: InterviewRecord) {
  return dimension.value === 'Overall'
    ? overall(interview)
    : interview.feedback?.scores.find((score: { name: string }) => score.name === dimension.value)?.value ?? null
}

/** Oldest first, so the line reads left to right through time. */
const trend = computed(() => filtered.value
  .slice()
  .reverse()
  .flatMap((interview: InterviewRecord) => {
    const value = valueOf(interview)
    return value == null ? [] : [{
      at: interview.createdAt,
      value,
      label: [interview.category, interview.difficulty].filter(Boolean).join(' · ') || 'Interview',
    }]
  }))

const trendNote = computed(() => {
  const points = trend.value
  if (points.length < 2) return 'One session so far. Practise again to see a trend.'
  const first = points[0]!.value
  const last = points.at(-1)!.value
  const delta = last - first
  if (Math.abs(delta) < 0.05) return `Level with your first session in this view, across ${points.length} sessions.`
  return `${Math.abs(delta).toFixed(1)} ${delta > 0 ? 'higher' : 'lower'} than your first session in this view, across ${points.length} sessions.`
})

const byDifficulty = computed(() => difficulties.map((option) => {
  const rows = filtered.value.filter((interview: InterviewRecord) => interview.difficulty === option.label)
  const values = rows.map(overall).filter((value): value is number => value != null)
  return {
    label: option.label,
    count: values.length,
    average: values.length ? values.reduce((total, value) => total + value, 0) / values.length : null,
  }
}))

const groups = computed(() => {
  const byCategory = new Map<string, InterviewRecord[]>()
  for (const interview of filtered.value) {
    const key = interview.category || 'Interview'
    byCategory.set(key, [...(byCategory.get(key) ?? []), interview])
  }
  return [...byCategory.entries()].map(([name, rows]) => ({
    category: name,
    count: rows.length,
    scores: rubric.map((item) => {
      const value = averageScore(rows, item.name)
      return {
        name: item.name,
        label: value == null ? '–/5' : `${value.toFixed(1)}/5`,
        width: value == null ? '0%' : `${value * 20}%`,
      }
    }),
    change: compared(rows),
  }))
})

function compared(rows: InterviewRecord[]) {
  const [latest, previous] = rows
  if (!latest || !previous) {
    return ''
  }
  const next = overall(latest)
  const prior = overall(previous)
  if (next == null || prior == null) {
    return ''
  }
  const delta = next - prior
  if (Math.abs(delta) < 0.05) {
    return 'The latest session scored about the same as the one before it.'
  }
  const direction = delta > 0 ? 'higher' : 'lower'
  return `The latest session scored ${Math.abs(delta).toFixed(1)} ${direction} than the one before it.`
}

onMounted(() => {
  load()
})
</script>

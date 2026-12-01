<template>
  <article class="card mt-4 grid animate-rise gap-6 p-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
    <div class="min-w-0">
      <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 class="text-base font-semibold">This week</h2>
        <p class="text-[13px] text-ink-faint">
          <span class="font-medium tabular-nums text-ink">{{ daysThisWeek }} of {{ goal }}</span>
          practice {{ goal === 1 ? 'day' : 'days' }}
        </p>
      </div>
      <p class="mt-1 text-sm text-ink-soft">{{ message }}</p>

      <ol class="mt-4 flex gap-2" aria-label="Practice days this week">
        <li
          v-for="day in week"
          :key="day.key"
          class="grid justify-items-center gap-1.5"
          :aria-label="`${day.name}: ${day.practised ? 'practised' : day.future ? 'still to come' : 'no practice'}`"
        >
          <span
            class="grid h-8 w-8 place-items-center rounded-full border text-[13px] font-medium transition-colors"
            :class="day.practised
              ? 'border-accent-solid bg-accent-solid text-white'
              : day.today
                ? 'border-ink text-ink'
                : day.future
                  ? 'border-dashed border-line-hover text-ink-faint'
                  : 'border-line-strong text-ink-faint'"
            aria-hidden="true"
          >
            <svg v-if="day.practised" viewBox="0 0 16 16" class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3.5 8.5l3 3 6-7" />
            </svg>
            <template v-else>{{ day.label }}</template>
          </span>
        </li>
      </ol>
    </div>

    <div class="flex flex-wrap items-center gap-3 sm:flex-col sm:items-end">
      <p v-if="streak > 0" class="inline-flex items-center gap-1.5 rounded-full border border-line-strong px-3 py-1 text-[13px] font-medium">
        <Icon name="Flash" :size="14" class="text-accent" />
        {{ streak }} {{ streak === 1 ? 'week' : 'weeks' }} in a row
      </p>
      <div class="flex flex-wrap gap-2">
        <Button v-if="workspaceName" to="/warmup" variant="secondary" size="sm">
          <Icon name="Sun1" :size="15" />
          Warm up
        </Button>
        <Button to="/dashboard/settings" variant="ghost" size="sm">
          Change goal
        </Button>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
const props = defineProps<{ workspaceName?: string }>()

const { goal, week, daysThisWeek, goalMet, streak, load } = usePracticeGoal()

const message = computed(() => {
  if (goalMet.value) {
    return 'Goal met for this week. Anything more is a bonus.'
  }
  const left = goal.value - daysThisWeek.value
  const base = `${left} more ${left === 1 ? 'day' : 'days'} to reach your goal.`
  return props.workspaceName ? `${base} A five-minute warm-up for ${props.workspaceName} counts.` : base
})

onMounted(load)
</script>

<template>
  <section class="mx-auto max-w-6xl">
    <PageHeader
      title="Set up the room"
      :description="active ? `This session is saved in ${active.name}. Its goals and job description shape the questions.` : 'You can start right away. Open a workspace when you are preparing for one role.'"
    />

    <div class="mt-8 grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <form class="card grid content-start gap-x-5 gap-y-5 self-start p-6 sm:grid-cols-2" @submit.prevent="start">
        <Select id="role" v-model="setup.role" label="Role" :options="roles" />
        <Select id="level" v-model="setup.level" label="Experience level" :options="levels" />
        <Select id="category" v-model="setup.category" label="Interview category" :options="categories" />
        <Select id="difficulty" v-model="setup.difficulty" label="Difficulty" :options="difficulties" />
        <Select id="duration" v-model="setup.duration" label="Duration" :options="durations" />
        <Select id="style" v-model="setup.style" label="Interviewer style" :options="styles" />

        <!-- Salary negotiation: optional details. The interviewer uses your numbers; Cue never supplies market figures. -->
        <fieldset v-if="setup.category === 'salary'" class="grid gap-4 rounded-2xl border border-line bg-sunken/60 p-4 sm:col-span-2 sm:grid-cols-2">
          <legend class="px-1 text-[13px] font-medium">Negotiation details <span class="font-normal text-ink-faint">(optional)</span></legend>
          <Field id="salary-target" v-model="negotiation.target" label="Your target range" placeholder="85,000 to 95,000" autocomplete="off" />
          <Field id="salary-offer" v-model="negotiation.offer" label="Current offer, if any" placeholder="80,000" autocomplete="off" />
          <Field id="salary-currency" v-model="negotiation.currency" label="Currency" placeholder="GBP" autocomplete="off" />
          <Field id="salary-other" v-model="negotiation.other" label="Also negotiating" placeholder="Start date, remote days, bonus" autocomplete="off" />
          <p class="text-xs leading-5 text-ink-faint sm:col-span-2">
            Cue does not know market rates. Bring your own research; the interviewer works with the numbers you give.
          </p>
        </fieldset>

        <p v-if="caseHint" class="flex gap-2.5 rounded-2xl border border-line bg-sunken/60 p-4 text-[13px] leading-5 text-ink-soft sm:col-span-2">
          <Icon name="Briefcase" :size="16" class="mt-0.5 shrink-0 text-ink-faint" />
          Case interviews are common for {{ labelFor('role', setup.role).toLowerCase() }} roles. They open once 15-minute sessions are available.
        </p>

        <div class="flex flex-wrap items-center gap-3 border-t border-line pt-5 mt-4 sm:col-span-2">
          <Button type="submit">
            <Icon name="Microphone2" :size="18" />
            Start interview
          </Button>
          <p class="text-[13px] text-ink-faint">Microphone required. Camera is optional.</p>
        </div>
      </form>

      <aside class="card bg-dots flex flex-col items-center px-6 py-8">
        <VoiceOrb state="idle" :size="180" />
        <p class="mt-4 text-sm font-medium text-ink">Session preview</p>
        <dl class="mt-5 w-full divide-y divide-line rounded-xl border border-line bg-surface">
          <div v-for="row in summary" :key="row.label" class="flex items-center justify-between gap-4 px-4 py-2.5">
            <dt class="text-[13px] text-ink-faint">{{ row.label }}</dt>
            <dd class="truncate text-right text-[13px] font-medium text-ink">{{ row.value }}</dd>
          </div>
        </dl>
      </aside>
    </div>
  </section>
</template>

<script setup lang="ts">
import {
  caseMinimumMinutes,
  caseRoles,
  categories,
  defaultSetup,
  difficulties,
  durations,
  emptyNegotiation,
  labelFor,
  levels,
  negotiationQuery,
  roles,
  setupQuery,
  styles,
} from '~/utils/interview'

definePageMeta({ layout: 'app' })
useHead({ title: 'Practise' })

const setup = reactive({ ...defaultSetup })
const negotiation = reactive({ ...emptyNegotiation })

const caseLocked = computed(() => Boolean(categories.find((option) => option.value === 'case')?.disabled))
const caseHint = computed(() => caseLocked.value && caseRoles.includes(setup.role))

// A case needs the minimum length; move the duration up when one is chosen.
watch(() => setup.category, (category) => {
  if (category === 'case' && Number(setup.duration) < caseMinimumMinutes) {
    setup.duration = String(caseMinimumMinutes)
  }
})

const summary = computed(() => [
  { label: 'Role', value: labelFor('role', setup.role) },
  { label: 'Level', value: labelFor('level', setup.level) },
  { label: 'Category', value: labelFor('category', setup.category) },
  { label: 'Difficulty', value: labelFor('difficulty', setup.difficulty) },
  { label: 'Duration', value: labelFor('duration', setup.duration) },
  { label: 'Interviewer', value: labelFor('style', setup.style) },
])

const { load: loadProfile } = useProfile()
const { active, load: loadWorkspaces } = useWorkspaces()

function applySetup(role: string, level: string) {
  if (roles.some((option) => option.value === role)) {
    setup.role = role
  }
  if (levels.some((option) => option.value === level)) {
    setup.level = level
  }
}

onMounted(async () => {
  const profile = await loadProfile()
  await loadWorkspaces().catch(() => {})
  applySetup(active.value?.role || profile.specialisation, active.value?.level || profile.level)
})

watch(active, (workspace) => {
  if (workspace) {
    applySetup(workspace.role, workspace.level)
  }
})

function start() {
  const extra = setup.category === 'salary' ? negotiationQuery(negotiation) : {}
  navigateTo({ path: '/interview', query: { ...setupQuery(setup), ...extra } })
}
</script>

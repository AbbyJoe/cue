<template>
  <PageLoading v-if="loading" />
  <section v-else class="mx-auto max-w-6xl">
    <PageHeader
      title="Coaching"
      :description="active
        ? `Talk through your ${active.name} interviews and keep track of what to practise next.`
        : 'Talk through your interviews and keep track of what to practise next.'"
    />

    <div v-if="waiting" class="card mt-8 flex items-center gap-4 px-5 py-4">
      <CueLogo :size="32" animated />
      <p class="text-sm text-ink-soft">Saving your coaching session. Its takeaways will join your practice list in a moment.</p>
    </div>

    <div v-if="!scored.length && !visibleSessions.length" class="mt-8">
      <EmptyState
        icon="Messages2"
        title="Nothing to coach yet"
        description="Once an interview has been scored, you can talk it through with your coach here and build a list of things to practise."
      >
        <Button to="/dashboard/practise">
          <Icon name="Microphone2" :size="18" />
          Practise an interview
        </Button>
      </EmptyState>
    </div>

    <template v-else>
      <div class="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <!-- Practice list: every takeaway, ticked off as the candidate works through them. -->
        <section class="card p-6" aria-labelledby="practice-list">
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="practice-list" class="text-base font-semibold">Your practice list</h2>
            <p v-if="items.length" class="text-[13px] text-ink-faint tabular-nums">{{ doneItems.length }} of {{ items.length }} done</p>
          </div>
          <div v-if="items.length" class="mt-3 h-1 overflow-hidden rounded-full bg-subtle">
            <span class="block h-full rounded-full bg-coach transition-[width] duration-300" :style="{ width: `${(doneItems.length / items.length) * 100}%` }" />
          </div>

          <p v-if="!items.length" class="mt-3 text-sm leading-6 text-ink-soft">
            When you finish a coaching session, the things you agreed to work on collect here.
          </p>
          <p v-else-if="!openItems.length" class="mt-5 text-sm leading-6 text-ink-soft">
            You have worked through everything. Practise another interview to see how it lands.
          </p>

          <ul v-if="openItems.length" class="mt-4 grid gap-1">
            <li v-for="item in openItems" :key="item.key">
              <TakeawayRow :item="item" @toggle="toggle(item)" />
            </li>
          </ul>

          <details v-if="doneItems.length" class="group mt-4 border-t border-line pt-4">
            <summary class="flex cursor-pointer list-none items-center gap-1.5 text-[13px] font-medium text-ink-soft hover:text-ink">
              <Icon name="ArrowRight2" :size="14" class="transition-transform group-open:rotate-90" />
              Done ({{ doneItems.length }})
            </summary>
            <ul class="mt-2 grid gap-1">
              <li v-for="item in doneItems" :key="item.key">
                <TakeawayRow :item="item" @toggle="toggle(item)" />
              </li>
            </ul>
          </details>
        </section>

        <!-- Start a session: scored interviews, the ones not yet coached first. -->
        <section class="card p-6" aria-labelledby="start-session">
          <h2 id="start-session" class="text-base font-semibold">Start a session</h2>
          <p class="mt-0.5 text-[13px] text-ink-faint">Pick an interview to talk through.</p>
          <p v-if="!startable.length" class="mt-4 text-sm leading-6 text-ink-soft">
            No scored interviews here yet.
          </p>
          <ul v-else class="mt-4 grid gap-3">
            <li v-for="interview in startable" :key="interview.id" class="rounded-2xl border border-line p-4">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <p class="truncate text-sm font-medium">{{ interview.role || 'Interview' }}</p>
                  <p class="mt-0.5 truncate text-[13px] text-ink-faint">{{ [interview.category, shortDate(interview.createdAt)].filter(Boolean).join(' · ') }}</p>
                </div>
                <span class="shrink-0 rounded-full border border-line-strong px-2 py-0.5 text-xs font-medium tabular-nums">{{ overall(interview) }}/5</span>
              </div>
              <p v-if="forInterview(interview.id).length" class="mt-2 text-xs text-coach-strong">
                Coached {{ forInterview(interview.id).length === 1 ? 'once' : `${forInterview(interview.id).length} times` }}
              </p>
              <div class="mt-3 flex gap-2">
                <Button v-if="!voiceUsed(interview.id)" :to="`/coach/${interview.id}`" size="sm">
                  <Icon name="Microphone2" :size="15" />
                  Talk
                </Button>
                <Button :to="`/dashboard/coaching/${interview.id}`" :variant="voiceUsed(interview.id) ? 'primary' : 'secondary'" size="sm">
                  <Icon name="MessageText" :size="15" />
                  Chat
                </Button>
              </div>
            </li>
          </ul>
          <NuxtLink v-if="scored.length > startable.length" to="/dashboard/history" class="mt-4 inline-block text-[13px] font-medium text-ink-soft hover:text-ink">
            See all interviews in History
          </NuxtLink>
        </section>
      </div>

      <!-- Past sessions, newest first. -->
      <section v-if="visibleSessions.length" class="mt-10" aria-labelledby="past-sessions">
        <h2 id="past-sessions" class="text-base font-semibold">Past sessions</h2>
        <ul class="mt-4 grid gap-3">
          <li v-for="session in visibleSessions" :key="session.id" class="card overflow-hidden">
            <details class="group">
              <summary class="flex cursor-pointer list-none items-center gap-4 px-5 py-4 transition-colors hover:bg-surface-hover">
                <span class="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-coach-line bg-coach-soft text-coach-strong">
                  <Icon :name="session.mode === 'voice' ? 'Microphone2' : 'MessageText'" :size="16" />
                </span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-sm font-medium">{{ interviewFor(session)?.role || 'Interview' }}</span>
                  <span class="mt-0.5 block truncate text-[13px] text-ink-faint">
                    {{ [session.mode === 'voice' ? 'Voice' : 'Text', when(session.createdAt), sessionLength(session)].filter(Boolean).join(' · ') }}
                  </span>
                </span>
                <span v-if="session.takeaways.length" class="hidden shrink-0 text-[13px] text-ink-faint tabular-nums sm:inline">
                  {{ session.completedTakeaways.length }} of {{ session.takeaways.length }} done
                </span>
                <Icon name="ArrowDown2" :size="16" class="shrink-0 text-ink-faint transition-transform group-open:rotate-180" />
              </summary>
              <div class="border-t border-line px-5 py-4">
                <template v-if="session.takeaways.length">
                  <p class="text-[13px] font-medium">Takeaways</p>
                  <ul class="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-6">
                    <li v-for="(item, index) in session.takeaways" :key="index" :class="{ 'text-ink-faint line-through': session.completedTakeaways.includes(index) }">
                      {{ item }}
                    </li>
                  </ul>
                </template>
                <p v-else class="text-sm text-ink-soft">No takeaways were saved for this session.</p>
                <ol v-if="session.transcript.length" class="mt-4 grid gap-3 border-t border-line pt-4">
                  <li v-for="(line, index) in session.transcript" :key="index" class="text-sm leading-6">
                    <span class="text-[13px] font-medium">{{ line.from === 'you' ? 'You' : 'Coach' }}</span>
                    <p class="text-ink-soft">{{ line.text }}</p>
                  </li>
                </ol>
                <Button :to="`/dashboard/coaching/${session.interviewId}`" variant="secondary" size="sm" class="mt-4">
                  <Icon name="MessageText" :size="15" />
                  Coach me on this interview again
                </Button>
              </div>
            </details>
          </li>
        </ul>
      </section>
    </template>
  </section>
</template>

<script setup lang="ts">
import type { CoachingSession } from '#shared/types/coaching'
import type { InterviewRecord } from '#shared/types/interview'

definePageMeta({ layout: 'app' })
useHead({ title: 'Coaching' })

interface TakeawayItem {
  key: string
  sessionId: string
  index: number
  text: string
  done: boolean
  source: string
}

const route = useRoute()
const toast = useToast()
const { active } = useWorkspaces()
const { interviews, pending: interviewsPending, load: loadInterviews } = useInterviews()
const { sessions, pending: sessionsPending, load: loadSessions, forInterview, voiceUsed, setDone } = useCoaching()
const loading = computed(() => interviewsPending.value || sessionsPending.value)

const byId = computed(() => new Map(interviews.value.map((interview: InterviewRecord) => [interview.id, interview])))

function interviewFor(session: CoachingSession) {
  return byId.value.get(session.interviewId)
}

/** Sessions about interviews in the open workspace, newest first. */
const visibleSessions = computed(() => sessions.value
  .filter((session: CoachingSession) => byId.value.has(session.interviewId))
  .slice()
  .reverse())

const items = computed<TakeawayItem[]>(() => visibleSessions.value.flatMap((session: CoachingSession) => {
  const interview = interviewFor(session)
  const source = [interview?.role, shortDate(session.createdAt)].filter(Boolean).join(' · ')
  return session.takeaways.map((text: string, index: number) => ({
    key: `${session.id}-${index}`,
    sessionId: session.id,
    index,
    text,
    done: session.completedTakeaways.includes(index),
    source,
  }))
}))
const openItems = computed(() => items.value.filter((item: TakeawayItem) => !item.done))
const doneItems = computed(() => items.value.filter((item: TakeawayItem) => item.done))

const scored = computed(() => interviews.value.filter((interview: InterviewRecord) => interview.feedback?.scores.length))
const startable = computed(() => scored.value
  .slice()
  .sort((a: InterviewRecord, b: InterviewRecord) => Number(forInterview(a.id).length > 0) - Number(forInterview(b.id).length > 0))
  .slice(0, 5))

async function toggle(item: TakeawayItem) {
  try {
    await setDone(item.sessionId, item.index, !item.done)
  } catch (caught) {
    const message = typeof caught === 'object' && caught && 'statusMessage' in caught && typeof caught.statusMessage === 'string' ? caught.statusMessage : ''
    toast.error(message || 'Couldn’t update that takeaway')
  }
}

function overall(interview: InterviewRecord) {
  const scores = interview.feedback?.scores ?? []
  const average = scores.reduce((total: number, score: { value: number }) => total + score.value, 0) / (scores.length || 1)
  return Math.round(average * 10) / 10
}

function when(iso: string) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

function shortDate(iso: string) {
  return iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : ''
}

function sessionLength(session: CoachingSession) {
  if (session.mode !== 'voice' || !session.durationSeconds) return ''
  const minutes = Math.floor(session.durationSeconds / 60)
  const seconds = session.durationSeconds % 60
  return minutes ? `${minutes} min${seconds ? ` ${seconds} sec` : ''}` : `${seconds} sec`
}

// After a session, wait for it to be saved and its takeaways worked out.
const waiting = ref(typeof route.query.coached === 'string')
let poll = 0

function waitForSession() {
  const interviewId = route.query.coached as string
  const before = forInterview(interviewId).length
  let tries = 0
  poll = window.setInterval(async () => {
    tries += 1
    await loadSessions()
    if (forInterview(interviewId).length > before || tries >= 10) {
      window.clearInterval(poll)
      waiting.value = false
    }
  }, 3000)
}

onMounted(async () => {
  await Promise.all([loadInterviews(), loadSessions()])
  if (waiting.value) waitForSession()
})

onBeforeUnmount(() => {
  window.clearInterval(poll)
})
</script>

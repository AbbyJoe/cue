<template>
  <PageLoading v-if="pending" />
  <section v-else class="mx-auto max-w-6xl">
    <PageHeader
      title="Past interviews"
      :description="active ? `Sessions in ${active.name}, with the transcript and assessment.` : 'Sessions outside a workspace, with the transcript and assessment.'"
    />
    <div v-if="waiting" class="card mt-8 flex items-center gap-4 px-5 py-4">
      <CueLogo :size="32" animated />
      <p class="text-sm text-ink-soft">Scoring this interview. It will show up here in a moment.</p>
    </div>
    <p v-else-if="scoreMissed" class="card mt-8 px-5 py-4 text-sm text-ink-soft">
      This interview could not be saved. Practise again when you are ready.
    </p>
    <p v-if="loadError" class="mt-8 text-sm text-danger">
      {{ loadError }}
    </p>
    <div v-else-if="interviews.length === 0 && !waiting" class="mt-8">
      <EmptyState
        icon="Clock"
        title="No interviews yet"
        description="Completed voice sessions will be listed here, with the role, the category, and the date."
      >
        <Button to="/dashboard/practise">
          <Icon name="Microphone2" :size="18" />
          Practise an interview
        </Button>
      </EmptyState>
    </div>
    <div v-else class="mt-8 grid gap-4">
      <article v-for="interview in interviews" :key="interview.id" class="card overflow-hidden">
        <!-- Header: always visible, toggles the details. -->
        <h2>
          <button
            type="button"
            class="flex w-full items-center gap-4 px-6 py-5 text-left transition-colors hover:bg-surface-hover"
            :aria-expanded="isOpen(interview.id)"
            :aria-controls="`interview-${interview.id}`"
            @click="toggle(interview.id)"
          >
            <span class="min-w-0 flex-1">
              <span class="block truncate text-base font-semibold">{{ interview.role || 'Interview' }}</span>
              <span class="mt-0.5 block truncate text-[13px] text-ink-faint">
                {{ [interview.level, interview.category].filter(Boolean).join(' · ') }}
              </span>
              <span class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-faint">
                <span class="inline-flex items-center gap-1.5">
                  <Icon name="Calendar" :size="13" />
                  {{ when(interview.createdAt) }}
                </span>
                <span v-if="callLength(interview)" class="inline-flex items-center gap-1.5" :title="interview.durationSeconds ? 'How long the interview lasted' : 'Length chosen at setup'">
                  <Icon name="Timer1" :size="13" />
                  {{ callLength(interview) }}
                </span>
              </span>
            </span>
            <span v-if="coachingFor(interview.id).length" class="hidden items-center gap-1.5 rounded-full border border-coach-line bg-coach-soft px-2.5 py-1 text-xs font-medium text-coach-strong sm:inline-flex">
              <Icon name="MessageText" :size="13" />
              {{ coachingFor(interview.id).length }} coaching
            </span>
            <span
              class="shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium tabular-nums"
              :class="overall(interview) == null ? 'border-line bg-sunken text-ink-faint' : 'border-line-strong bg-surface text-ink'"
            >
              {{ overall(interview) == null ? 'Not scored' : `${overall(interview)}/5` }}
            </span>
            <Icon
              name="ArrowDown2"
              :size="16"
              class="shrink-0 text-ink-faint transition-transform duration-200"
              :class="{ 'rotate-180': isOpen(interview.id) }"
            />
          </button>
        </h2>

        <!-- Details: collapse with a height transition. -->
        <div
          :id="`interview-${interview.id}`"
          class="grid transition-[grid-template-rows] duration-300 ease-out"
          :class="isOpen(interview.id) ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'"
          :inert="!isOpen(interview.id)"
        >
          <div class="min-h-0 overflow-hidden">
            <div class="px-6 pb-6">
        <template v-if="interview.feedback">
          <p class="text-sm leading-6">
            {{ interview.feedback.summary }}
          </p>
          <ul v-if="interview.feedback.scores.length" class="mt-5 grid gap-4 sm:grid-cols-2">
            <li v-for="score in interview.feedback.scores" :key="score.name">
              <div class="flex items-baseline justify-between text-xs">
                <span class="text-ink-soft">{{ score.name }}</span>
                <span class="font-medium tabular-nums">{{ score.value }}/5</span>
              </div>
              <div class="mt-1.5 h-1 overflow-hidden rounded-full bg-subtle">
                <span class="block h-full rounded-full bg-accent" :style="{ width: `${score.value * 20}%` }" />
              </div>
              <p v-if="score.note" class="mt-1.5 text-xs leading-5 text-ink-soft">
                {{ score.note }}
              </p>
            </li>
          </ul>
          <div v-if="interview.feedback.strengths.length || interview.feedback.improvements.length" class="mt-5 grid gap-4 sm:grid-cols-2">
            <div v-if="interview.feedback.strengths.length">
              <h3 class="text-[13px] font-medium">
                Strengths
              </h3>
              <ul class="mt-2 space-y-1.5 text-sm leading-6">
                <li v-for="item in interview.feedback.strengths" :key="item">
                  {{ item }}
                </li>
              </ul>
            </div>
            <div v-if="interview.feedback.improvements.length">
              <h3 class="text-[13px] font-medium">
                To work on
              </h3>
              <ul class="mt-2 space-y-1.5 text-sm leading-6">
                <li v-for="item in interview.feedback.improvements" :key="item">
                  {{ item }}
                </li>
              </ul>
            </div>
          </div>
        </template>
        <p v-else class="text-sm leading-6 text-ink-soft">
          This interview has no assessment.
        </p>

        <section v-if="coachingFor(interview.id).length" class="mt-6 grid gap-3 border-t border-line pt-5">
          <h3 class="text-base font-semibold">Coaching</h3>
          <article
            v-for="session in coachingFor(interview.id)"
            :key="session.id"
            class="rounded-2xl border border-coach-line bg-coach-soft/60 p-4"
          >
            <p class="text-[13px] text-ink-faint">
              {{ session.mode === 'voice' ? 'Voice' : 'Text' }} session · {{ when(session.createdAt) }}
            </p>
            <template v-if="session.takeaways.length">
              <p class="mt-2 text-[13px] font-medium">Things to practise next</p>
              <ul class="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-6">
                <li v-for="item in session.takeaways" :key="item">{{ item }}</li>
              </ul>
            </template>
            <p v-else class="mt-2 text-sm text-ink-soft">No takeaways were saved for this session.</p>
            <details v-if="session.transcript.length" class="mt-3">
              <summary class="cursor-pointer text-[13px] font-medium">Conversation</summary>
              <ol class="mt-3 space-y-3">
                <li v-for="(line, index) in session.transcript" :key="index" class="text-sm leading-6">
                  <span class="text-[13px] font-medium">{{ line.from === 'you' ? 'You' : 'Coach' }}</span>
                  <p>{{ line.text }}</p>
                </li>
              </ol>
            </details>
          </article>
        </section>

        <details v-if="interview.transcript.length" class="mt-5">
          <summary class="cursor-pointer text-sm font-medium">
            Transcript
          </summary>
          <ol class="mt-3 space-y-3">
            <li v-for="(line, index) in interview.transcript" :key="index" class="text-sm leading-6">
              <span class="text-[13px] font-medium">
                {{ line.from === 'you' ? 'You' : 'Interviewer' }}
              </span>
              <p>{{ line.text }}</p>
            </li>
          </ol>
        </details>
            </div>
          </div>
        </div>

        <!-- Footer: actions stay visible whether the card is open or closed. Delete asks once first. -->
        <footer class="flex min-h-[3.75rem] flex-wrap items-center justify-between gap-3 border-t border-line bg-sunken/50 px-6 py-3">
          <template v-if="removing === interview.id">
            <p class="text-[13px] font-medium text-danger">
              Delete this interview{{ coachingFor(interview.id).length ? ' and its coaching sessions' : '' }}? This can’t be undone.
            </p>
            <div class="flex gap-1.5">
              <Button variant="ghost" size="sm" :disabled="deleting" @click="removing = null">
                <Icon name="CloseCircle" :size="15" />
                Cancel
              </Button>
              <Button variant="danger" size="sm" :loading="deleting" @click="confirmRemove(interview.id)">
                <Icon v-if="!deleting" name="Trash" :size="15" />
                Delete
              </Button>
            </div>
          </template>
          <template v-else>
            <div class="flex flex-wrap gap-2">
              <template v-if="interview.feedback?.scores.length">
                <Button v-if="!voiceUsed(interview.id)" :to="`/coach/${interview.id}`" size="sm">
                  <Icon name="Microphone2" :size="16" />
                  Talk it through with your coach
                </Button>
                <Button :to="`/dashboard/coaching/${interview.id}`" :variant="voiceUsed(interview.id) ? 'primary' : 'secondary'" size="sm">
                  <Icon name="MessageText" :size="16" />
                  Chat with your coach
                </Button>
              </template>
              <Button :to="again(interview)" variant="secondary" size="sm">
                Practise this again
              </Button>
              <Button v-if="nextLesson(interview)" :to="`/dashboard/learning/${nextLesson(interview)?.slug}`" variant="ghost" size="sm">
                Review {{ nextLesson(interview)?.title }}
              </Button>
            </div>
            <Button
              variant="ghost"
              size="sm"
              class="hover:!bg-danger-soft hover:!text-danger"
              :aria-label="`Delete the ${interview.role || 'interview'} session from ${when(interview.createdAt)}`"
              @click="removing = interview.id"
            >
              <Icon name="Trash" :size="15" />
              Delete
            </Button>
          </template>
        </footer>
      </article>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { InterviewRecord } from '#shared/types/interview'
import { lessonFor, weakestScore } from '~/utils/coaching'
import { valueFor } from '~/utils/interview'

definePageMeta({ layout: 'app' })
useHead({ title: 'History' })

const { active } = useWorkspaces()
const route = useRoute()
const waiting = ref(route.query.pending === '1')
const scoreMissed = ref(false)
const { interviews, pending, error: loadError, load, remove } = useInterviews()
const toast = useToast()
// Coaching sessions, shown under the interview they discuss.
const { load: loadCoaching, forInterview: coachingFor, voiceUsed, forget } = useCoaching()
let poll = 0

// Cards start closed, except the newest one and any interview just coached.
const open = ref(new Set<string>())

function isOpen(id: string) {
  return open.value.has(id)
}

function toggle(id: string) {
  const next = new Set(open.value)
  if (!next.delete(id)) {
    next.add(id)
  }
  open.value = next
}

function openDefaults() {
  const ids = [interviews.value[0]?.id, route.query.coached].filter((id): id is string => typeof id === 'string')
  open.value = new Set([...open.value, ...ids])
}

/** How long the interview lasted ("7 min 20 sec"), or the length chosen at setup for older interviews. */
function callLength(interview: InterviewRecord) {
  const seconds = interview.durationSeconds
  if (!seconds) {
    const planned = interview.duration.match(/\d+/)?.[0]
    return planned ? `${planned} min session` : ''
  }
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  if (minutes === 0) return `${rest} sec`
  return rest ? `${minutes} min ${rest} sec` : `${minutes} min`
}

/** The average of the scores, to one decimal place, or null when the interview was not scored. */
function overall(interview: InterviewRecord) {
  const scores = interview.feedback?.scores ?? []
  if (!scores.length) {
    return null
  }
  const average = scores.reduce((total: number, score: { value: number }) => total + score.value, 0) / scores.length
  return Math.round(average * 10) / 10
}

const removing = ref<string | null>(null)
const deleting = ref(false)

async function confirmRemove(id: string) {
  deleting.value = true
  try {
    await remove(id)
    forget(id)
    removing.value = null
    toast.success('Interview deleted')
  } catch {
    toast.error('Couldn’t delete the interview')
  } finally {
    deleting.value = false
  }
}

function when(iso: string) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

function again(interview: InterviewRecord) {
  const query: Record<string, string> = {}
  const role = valueFor('role', interview.role)
  const level = valueFor('level', interview.level)
  const category = valueFor('category', interview.category)
  if (role) query.role = role
  if (level) query.level = level
  if (category) query.category = category
  return { path: '/interview', query }
}

function nextLesson(interview: InterviewRecord) {
  const weak = weakestScore([interview])
  return weak ? lessonFor(weak.name) : null
}

onMounted(async () => {
  await Promise.all([load(), loadCoaching()])
  openDefaults()
  if (!waiting.value) {
    return
  }
  const fresh = interviews.value.some((interview: InterviewRecord) => Date.now() - new Date(interview.createdAt).getTime() < 20 * 1000)
  if (fresh) {
    waiting.value = false
    return
  }
  const known = new Set(interviews.value.map((interview: InterviewRecord) => interview.id as string))
  let tries = 0
  poll = window.setInterval(async () => {
    tries += 1
    await load(true)
    const arrived = interviews.value.some((interview: InterviewRecord) => !known.has(interview.id as string) || Date.now() - new Date(interview.createdAt).getTime() < 20 * 1000)
    if (arrived || tries >= 15) {
      window.clearInterval(poll)
      waiting.value = false
      scoreMissed.value = !arrived
      openDefaults()
    }
  }, 4000)
})

onBeforeUnmount(() => {
  window.clearInterval(poll)
})
</script>

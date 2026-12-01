<template>
  <!-- Fills the space under the top bar, so only the messages scroll and the composer stays in reach. -->
  <section class="mx-auto -mb-16 flex h-[calc(100dvh-3.5rem-1.75rem)] max-w-6xl gap-6 lg:h-[calc(100dvh-3.5rem-2.25rem)]">
    <div class="flex min-w-0 flex-1 flex-col">
      <header class="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div class="flex min-w-0 items-center gap-3">
          <NuxtLink
            to="/dashboard/coaching"
            class="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line-strong bg-surface text-ink-soft shadow-xs transition-colors hover:border-line-hover hover:text-ink"
            aria-label="Back to coaching"
          >
            <Icon name="ArrowLeft2" :size="16" />
          </NuxtLink>
          <div class="min-w-0">
            <h1 class="truncate text-base font-semibold">Coaching session</h1>
            <p class="truncate text-[13px] text-ink-faint">{{ meta || 'Talking through your interview' }}</p>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <Button v-if="context?.voiceAvailable" :to="`/coach/${interviewId}`" variant="secondary" size="sm">
            <Icon name="Microphone2" :size="15" />
            <span class="hidden sm:inline">Switch to voice</span>
          </Button>
          <Button size="sm" :loading="leaving" :disabled="thinking" @click="leave()">
            Finish and save
          </Button>
        </div>
      </header>

      <div ref="scroller" class="min-h-0 flex-1 overflow-y-auto" aria-live="polite">
        <ol class="mx-auto grid max-w-3xl gap-5 py-6">
          <li v-for="(line, index) in lines" :key="index" :class="line.from === 'you' ? 'flex justify-end' : 'flex gap-3'">
            <template v-if="line.from === 'coach'">
              <CoachAvatar v-if="startsGroup(index)" />
              <span v-else class="w-8 shrink-0" />
              <div class="min-w-0 max-w-[85%]">
                <p v-if="startsGroup(index)" class="mb-1 text-[13px] font-medium">Coach</p>
                <p class="whitespace-pre-line rounded-2xl rounded-tl-md border border-line bg-surface px-4 py-3 text-[15px] leading-7 text-ink shadow-xs">{{ line.text }}</p>
              </div>
            </template>
            <p v-else class="max-w-[80%] whitespace-pre-line rounded-2xl rounded-tr-md bg-accent-solid px-4 py-3 text-[15px] leading-7 text-white">{{ line.text }}</p>
          </li>

          <li v-if="thinking" class="flex gap-3">
            <CoachAvatar v-if="!lines.length || lines.at(-1)?.from === 'you'" />
            <div>
              <p v-if="!lines.length" class="mb-1 text-[13px] font-medium">Coach</p>
              <div class="inline-flex items-center gap-2.5 rounded-2xl rounded-tl-md border border-line bg-surface px-3.5 py-2.5 shadow-xs" role="status">
                <CueLogo :size="22" animated aria-hidden="true" />
                <span class="text-[13px] text-ink-faint">{{ lines.length ? 'Thinking…' : 'Reading your interview…' }}</span>
              </div>
            </div>
          </li>

          <li v-if="error" class="flex justify-center">
            <p class="rounded-full border border-danger/30 bg-danger-soft px-4 py-2 text-[13px] text-danger">
              {{ error }}
              <button v-if="canRetry" type="button" class="ml-1 font-medium underline" @click="ask()">Try again</button>
            </p>
          </li>
        </ol>
      </div>

      <div class="mx-auto w-full max-w-3xl pb-5">
        <div v-if="showSuggestions" class="mb-3 flex flex-wrap gap-2">
          <button
            v-for="suggestion in suggestions"
            :key="suggestion"
            type="button"
            class="rounded-full border border-line-strong bg-surface px-3.5 py-1.5 text-[13px] text-ink-soft shadow-xs transition-colors hover:border-coach-line hover:bg-coach-soft hover:text-ink"
            @click="send(suggestion)"
          >
            {{ suggestion }}
          </button>
        </div>

        <form
          class="flex items-end gap-2 rounded-3xl border border-line-strong bg-surface p-2 pl-4 shadow-soft transition-colors focus-within:border-accent"
          @submit.prevent="send()"
        >
          <label class="sr-only" for="coach-message">Message your coach</label>
          <textarea
            id="coach-message"
            ref="input"
            v-model="draft"
            rows="1"
            maxlength="2000"
            class="max-h-48 min-h-[2.5rem] flex-1 resize-none bg-transparent py-2 text-[15px] leading-6 outline-none placeholder:text-ink-faint disabled:cursor-not-allowed"
            :placeholder="atLimit ? 'This conversation is at its limit. Finish to save it.' : 'Ask about an answer, or try one again…'"
            :disabled="atLimit"
            @input="grow"
            @keydown.enter.exact.prevent="send()"
          />
          <button
            type="submit"
            class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent-solid text-white shadow-button transition-[background-color,opacity] hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="!draft.trim() || thinking || atLimit"
            aria-label="Send"
          >
            <Icon name="ArrowUp" :size="18" />
          </button>
        </form>
        <p class="mt-2 px-4 text-xs text-ink-faint">
          Enter to send, Shift + Enter for a new line. Your takeaways are saved when you finish.
        </p>
      </div>
    </div>

    <!-- The interview at a glance, so the scores are in view while talking about them. -->
    <!-- Cards keep their full height ([&>*]:shrink-0); the panel scrolls instead of squeezing them. -->
    <aside v-if="context" class="hidden w-80 shrink-0 flex-col gap-4 overflow-y-auto pb-6 xl:flex [&>*]:shrink-0">
      <div class="card p-5">
        <h2 class="text-base font-semibold">About this interview</h2>
        <p class="mt-0.5 text-[13px] text-ink-faint">{{ meta }}</p>
        <p class="mt-3 text-sm leading-6 text-ink-soft">{{ context.summary }}</p>
        <ul class="mt-4 grid gap-3">
          <li v-for="score in context.scores" :key="score.name">
            <div class="flex items-baseline justify-between text-[13px]">
              <span class="text-ink-soft">{{ score.name }}</span>
              <span class="font-medium tabular-nums">{{ score.value }}/5</span>
            </div>
            <div class="mt-1.5 h-1 overflow-hidden rounded-full bg-subtle">
              <span class="block h-full rounded-full bg-accent" :style="{ width: `${score.value * 20}%` }" />
            </div>
          </li>
        </ul>
      </div>
      <div v-if="context.improvements.length" class="card p-5">
        <h2 class="text-base font-semibold">To work on</h2>
        <ul class="mt-2 grid gap-2">
          <li v-for="item in context.improvements" :key="item">
            <button
              type="button"
              class="w-full rounded-xl px-3 py-2 text-left text-sm leading-6 text-ink-soft transition-colors hover:bg-coach-soft hover:text-ink disabled:pointer-events-none"
              :disabled="thinking || atLimit"
              title="Ask the coach about this"
              @click="send(`Can we work on this: ${item}`)"
            >
              {{ item }}
            </button>
          </li>
        </ul>
      </div>
      <div v-if="context.voiceAvailable" class="relative isolate overflow-hidden rounded-[1.25rem] border border-coach-line bg-coach-soft p-5">
        <h2 class="text-base font-semibold">Prefer to talk?</h2>
        <p class="mt-1 text-sm leading-6 text-ink-soft">Practising answers out loud is closer to the real thing. One voice session, up to 10 minutes.</p>
        <Button :to="`/coach/${interviewId}`" variant="secondary" size="sm" class="mt-4">
          <Icon name="Microphone2" :size="15" />
          Switch to voice
        </Button>
      </div>
    </aside>
  </section>
</template>

<script setup lang="ts">
import type { CoachingContext, CoachingLine } from '#shared/types/coaching'

const props = defineProps<{ interviewId: string }>()

// Matches maxTextLines on the server.
const maxLines = 60
const suggestions = [
  'Why was my lowest score low?',
  'Help me redo my weakest answer',
  'What should I practise next?',
]

const lines = ref<CoachingLine[]>([])
const context = ref<CoachingContext | null>(null)
const draft = ref('')
const thinking = ref(false)
const error = ref('')
const canRetry = ref(false)
const scroller = ref<HTMLElement | null>(null)
const input = ref<HTMLTextAreaElement | null>(null)
const startedAt = Date.now()
const atLimit = computed(() => lines.value.length >= maxLines - 1)
const showSuggestions = computed(() => !thinking.value && lines.value.length === 1 && lines.value[0]?.from === 'coach')

const meta = computed(() => {
  if (!context.value) return ''
  const date = context.value.createdAt
    ? new Date(context.value.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })
    : ''
  return [context.value.role, context.value.category, date].filter(Boolean).join(' · ')
})

/** A coach message shows the avatar and name only when it follows one of yours. */
function startsGroup(index: number) {
  return index === 0 || lines.value[index - 1]?.from !== lines.value[index]?.from
}

function grow() {
  const el = input.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}

async function ask() {
  thinking.value = true
  error.value = ''
  canRetry.value = false
  try {
    const { reply } = await $fetch<{ reply: string }>('/api/v1/coaching/chat', {
      method: 'POST',
      body: { interviewId: props.interviewId, messages: lines.value },
    })
    lines.value = [...lines.value, { from: 'coach', text: reply }]
  } catch (caught) {
    const status = typeof caught === 'object' && caught && 'statusCode' in caught ? caught.statusCode : 0
    const message = typeof caught === 'object' && caught && 'statusMessage' in caught && typeof caught.statusMessage === 'string' ? caught.statusMessage : ''
    error.value = message || 'The coach could not reply. Try again in a moment.'
    canRetry.value = status !== 404 && status !== 409 && status !== 429
  } finally {
    thinking.value = false
  }
}

async function send(text = draft.value.trim()) {
  if (!text || thinking.value || atLimit.value) return
  if (text === draft.value.trim()) {
    draft.value = ''
    await nextTick()
    grow()
  }
  lines.value = [...lines.value, { from: 'you', text }]
  await ask()
  input.value?.focus()
}

watch(() => [lines.value.length, thinking.value, error.value], async () => {
  await nextTick()
  scroller.value?.scrollTo({ top: scroller.value.scrollHeight, behavior: 'smooth' })
})

const leaving = ref(false)
let saved = false

function save() {
  if (saved || !lines.value.some((line: CoachingLine) => line.from === 'you')) return false
  saved = true
  void $fetch('/api/v1/coaching', {
    method: 'POST',
    body: {
      mode: 'text',
      interviewId: props.interviewId,
      transcript: lines.value,
      elapsed: Math.round((Date.now() - startedAt) / 1000),
    },
  }).catch(() => {})
  return true
}

async function leave() {
  if (leaving.value) return
  leaving.value = true
  await navigateTo(save() ? `/dashboard/coaching?coached=${props.interviewId}` : '/dashboard/coaching')
}

onMounted(() => {
  void ask()
  $fetch<CoachingContext>('/api/v1/coaching/context', { query: { interviewId: props.interviewId } })
    .then((value) => { context.value = value })
    .catch(() => {})
})

// Leaving another way (back button, sidebar) still keeps the conversation.
onBeforeUnmount(() => {
  save()
})
</script>

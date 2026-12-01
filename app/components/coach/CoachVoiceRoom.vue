<template>
  <div class="grid min-h-screen grid-rows-[auto_1fr_auto] gap-6 bg-canvas px-5 pb-7 pt-5">
    <header class="flex items-center justify-between gap-4">
      <div :class="pill">
        <span
          class="h-[0.45rem] w-[0.45rem] rounded-full"
          :class="micOn ? 'bg-coach shadow-[0_0_0_3px_rgba(124,92,246,0.18)]' : 'bg-ink-faint'"
        />
        {{ statusLabel }}
      </div>
      <p class="hidden text-center text-sm text-ink-soft lg:block">Coaching session</p>
      <p :class="pill">{{ clock }}</p>
    </header>

    <div class="grid content-center gap-4" :class="{ 'lg:grid-cols-[minmax(0,1fr)_22rem]': transcriptOpen }">
      <article>
        <div class="relative isolate grid h-[clamp(18rem,56vh,30rem)] place-items-center overflow-hidden rounded-[1.25rem] border border-line bg-sunken">
          <div class="pointer-events-none absolute inset-0 -z-10 animate-drift blur-2xl" :style="{ background: wash }" aria-hidden="true" />
          <VoiceOrb tone="coach" :state="orbState" :level="mode === 'speaking' || micOn ? level : 0" :size="orbSize" />
          <p class="absolute bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[13px] font-medium text-coach-strong">
            {{ caption }}
          </p>
        </div>
        <p class="mt-2.5 text-[13px] text-ink-soft">Your coach</p>
        <div v-if="error" class="mt-4 flex flex-wrap items-center justify-center gap-3 text-center">
          <p class="text-[13px] text-danger">{{ error }}</p>
          <Button :to="`/dashboard/coaching/${interviewId}`" variant="secondary" size="sm">
            Chat in text instead
          </Button>
        </div>
      </article>

      <aside v-if="transcriptOpen" class="flex h-[clamp(18rem,56vh,30rem)] flex-col self-start overflow-hidden rounded-[1.25rem] border border-line bg-surface">
        <div class="shrink-0 border-b border-line px-5 pb-4 pt-[1.1rem]">
          <h2 class="text-base font-semibold">Transcript</h2>
          <p class="mt-0.5 text-xs text-ink-faint">Up to 10 minutes. Takeaways are saved when you finish.</p>
        </div>
        <div ref="scroller" class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
          <p v-if="!lines.length" class="text-sm leading-relaxed text-ink-soft">
            Your coach will start by picking out a few moments from the interview.
          </p>
          <p v-for="(line, index) in lines" :key="index" class="text-sm leading-relaxed text-ink-soft">
            <span class="font-medium text-ink">{{ line.from === 'you' ? 'You' : 'Coach' }}</span>
            {{ line.text }}
          </p>
        </div>
      </aside>
    </div>

    <footer class="flex justify-center gap-[0.85rem]">
      <button
        type="button"
        :class="[round(micOn), 'disabled:opacity-60']"
        :aria-pressed="micOn"
        :disabled="status === 'connecting'"
        :title="micOn ? 'Mute' : muted ? 'Unmute' : 'Connect microphone'"
        @click="onMic"
      >
        <Icon :name="micOn ? 'Microphone' : 'MicrophoneSlash'" :size="20" />
      </button>
      <button type="button" :class="round(transcriptOpen)" :aria-pressed="transcriptOpen" title="Transcript" @click="transcriptOpen = !transcriptOpen">
        <Icon name="MessageText" :size="20" />
      </button>
      <button
        type="button"
        class="grid h-[3.4rem] w-[3.4rem] place-items-center rounded-full border border-danger bg-danger text-white shadow-button transition-colors duration-150 hover:bg-danger-hover disabled:opacity-60"
        title="End coaching session"
        :disabled="leaving"
        @click="leave()"
      >
        <Icon name="CallSlash" :size="20" />
      </button>
    </footer>
  </div>
</template>

<script setup lang="ts">
import type { CoachingVoiceSession } from '#shared/types/coaching'

const props = defineProps<{ interviewId: string }>()

const pill = 'inline-flex min-h-8 items-center gap-[0.45rem] rounded-full border border-line bg-surface px-[0.8rem] text-xs font-medium text-ink shadow-xs'
// Lilac and sky, so the coach room reads as calmer and different from the sunrise interview tile.
const wash = 'radial-gradient(45% 60% at 22% 62%, rgba(226, 221, 251, 1), transparent 70%), radial-gradient(38% 52% at 82% 38%, rgba(199, 230, 245, 0.95), transparent 70%), radial-gradient(30% 40% at 60% 88%, rgba(205, 239, 226, 0.7), transparent 70%)'

const maxSeconds = ref(600)
const {
  status,
  mode,
  muted,
  level,
  error,
  lines,
  conversationId,
  start,
  end,
  toggleMute,
  nudge,
} = useVoiceSession('coach', async () => {
  const session = await $fetch<CoachingVoiceSession>('/api/v1/coaching/session', {
    method: 'POST',
    body: { interviewId: props.interviewId },
  })
  maxSeconds.value = session.maxSeconds
  return { token: session.token, dynamicVariables: session.dynamicVariables, userId: session.dynamicVariables.user_id }
}, 80)

const micOn = computed(() => status.value === 'connected' && !muted.value)
const transcriptOpen = ref(true)
const orbSize = ref(260)
const scroller = ref<HTMLElement | null>(null)

function round(on: boolean) {
  return [
    'grid h-[3.4rem] w-[3.4rem] place-items-center rounded-full border transition-colors duration-150',
    on
      ? 'border-accent-solid bg-accent-solid text-white shadow-button hover:bg-accent-hover'
      : 'border-line bg-surface text-ink shadow-xs hover:border-line-strong hover:bg-surface-hover',
  ]
}

const orbState = computed(() => {
  if (status.value === 'error') return 'error' as const
  if (status.value === 'connecting') return 'connecting' as const
  if (mode.value === 'speaking') return 'speaking' as const
  if (micOn.value) return 'listening' as const
  return 'idle' as const
})

const statusLabel = computed(() => {
  if (status.value === 'connecting') return 'Connecting'
  if (status.value === 'error') return 'Offline'
  if (muted.value) return 'Muted'
  if (mode.value === 'speaking') return 'Coach'
  if (status.value === 'connected') return 'Your turn'
  return 'Standby'
})

const caption = computed(() => {
  if (status.value === 'connecting') return 'Connecting…'
  if (mode.value === 'speaking') return 'Speaking…'
  if (micOn.value) return 'Listening'
  return 'Waiting for microphone'
})

// Clock: counts down from the cap, nudges the coach to wrap up with a minute left, then ends.
const elapsed = ref(0)
const remaining = computed(() => Math.max(0, maxSeconds.value - elapsed.value))
const clock = computed(() => `${Math.floor(remaining.value / 60)}:${String(remaining.value % 60).padStart(2, '0')}`)
let ticker = 0
let nudged = false

function startClock() {
  if (ticker) return
  ticker = window.setInterval(() => {
    elapsed.value += 1
    if (!nudged && remaining.value <= 60) {
      nudged = true
      nudge('About one minute is left in this coaching session. Start closing now: give a short summary and two or three specific things to practise next.')
    }
    if (remaining.value <= 0) {
      void leave()
    }
  }, 1000)
}

watch(status, (value) => {
  if (value === 'connected') startClock()
})

watch(() => lines.value.length, async () => {
  await nextTick()
  scroller.value?.scrollTo({ top: scroller.value.scrollHeight, behavior: 'smooth' })
})

async function onMic() {
  if (status.value === 'connected') {
    toggleMute()
    return
  }
  await start()
}

const leaving = ref(false)
const toast = useToast()

async function leave() {
  if (leaving.value) return
  leaving.value = true
  window.clearInterval(ticker)
  ticker = 0
  const transcript = lines.value.map((line) => ({ from: line.from, text: line.text }))
  const id = conversationId.value
  const spoke = transcript.some((line) => line.from === 'you')
  await end()
  if (spoke && /^[A-Za-z0-9_-]{8,80}$/.test(id)) {
    void $fetch('/api/v1/coaching', {
      method: 'POST',
      body: { mode: 'voice', interviewId: props.interviewId, conversationId: id, transcript, elapsed: elapsed.value },
    }).catch(() => {})
    await navigateTo(`/dashboard/coaching?coached=${props.interviewId}`)
    return
  }
  if (!spoke) {
    toast.info('Nothing was said, so this session was not saved.')
  }
  await navigateTo('/dashboard/coaching')
}

function setSizes() {
  orbSize.value = window.innerWidth < 720 ? 200 : 260
}

onMounted(() => {
  setSizes()
  window.addEventListener('resize', setSizes)
  transcriptOpen.value = window.innerWidth >= 1024
  void start()
})

onBeforeUnmount(() => {
  window.clearInterval(ticker)
  window.removeEventListener('resize', setSizes)
})
</script>

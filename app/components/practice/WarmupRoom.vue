<template>
  <div class="grid min-h-screen grid-rows-[auto_1fr_auto] gap-6 bg-canvas px-5 pb-7 pt-5">
    <header class="flex items-center justify-between gap-4">
      <div :class="pill">
        <span
          class="h-[0.45rem] w-[0.45rem] rounded-full"
          :class="micOn ? 'bg-accent shadow-[0_0_0_3px_rgba(47,107,255,0.18)]' : 'bg-ink-faint'"
        />
        {{ statusLabel }}
      </div>
      <p class="hidden text-center text-sm text-ink-soft lg:block">
        Warm-up{{ workspaceName ? ` · ${workspaceName}` : '' }}
      </p>
      <p :class="pill">{{ clock }}</p>
    </header>

    <div class="mx-auto grid w-full max-w-5xl content-center gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <article>
        <div class="relative isolate grid h-[clamp(18rem,52vh,28rem)] place-items-center overflow-hidden rounded-[1.25rem] border border-line bg-sunken">
          <div class="aurora -z-10 animate-drift" aria-hidden="true" />
          <VoiceOrb :state="orbState" :level="mode === 'speaking' || micOn ? level : 0" :size="orbSize" />
          <p class="absolute bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[13px] font-medium text-accent-strong">
            {{ caption }}
          </p>
        </div>
        <p v-if="error" class="mt-3 text-center text-[13px] text-danger">{{ error }}</p>
      </article>

      <!-- The three questions: no surprises on interview day. -->
      <aside class="card self-start p-5">
        <h2 class="text-base font-semibold">Today’s warm-up</h2>
        <p class="mt-0.5 text-[13px] text-ink-faint">Three questions, five minutes, no score.</p>
        <ol v-if="questions.length" class="mt-4 grid gap-3">
          <li v-for="(question, index) in questions" :key="index" class="flex gap-3 text-sm leading-6">
            <span class="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-sunken text-xs font-medium tabular-nums text-ink-soft">{{ index + 1 }}</span>
            {{ question }}
          </li>
        </ol>
        <div v-else class="mt-4 flex items-center gap-2 text-sm text-ink-soft">
          <CueLogo :size="20" animated />
          Choosing your questions…
        </div>
        <p class="mt-4 border-t border-line pt-4 text-xs leading-5 text-ink-faint">
          Keep answers short. The interviewer will give you one thing that worked and one reminder after each.
        </p>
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
      <button
        type="button"
        class="grid h-[3.4rem] w-[3.4rem] place-items-center rounded-full border border-danger bg-danger text-white shadow-button transition-colors duration-150 hover:bg-danger-hover disabled:opacity-60"
        title="End warm-up"
        :disabled="leaving"
        @click="leave()"
      >
        <Icon name="CallSlash" :size="20" />
      </button>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { labelFor } from '~/utils/interview'

const pill = 'inline-flex min-h-8 items-center gap-[0.45rem] rounded-full border border-line bg-surface px-[0.8rem] text-xs font-medium text-ink shadow-xs'

const { activeId, load: loadWorkspaces } = useWorkspaces()
const questions = ref<string[]>([])
const workspaceName = ref('')
const workspaceId = ref<string | null>(null)
const maxSeconds = ref(300)

const { status, mode, muted, level, error, lines, conversationId, start, end, toggleMute, nudge } = useVoiceSession('interviewer', async () => {
  await loadWorkspaces().catch(() => {})
  workspaceId.value = activeId.value ?? null
  const session = await $fetch<{
    token: string
    dynamicVariables: Record<string, string>
    questions: string[]
    workspaceName: string
    maxSeconds: number
  }>('/api/v1/warmups/session', { method: 'POST', body: { workspaceId: workspaceId.value } })
  questions.value = session.questions
  workspaceName.value = session.workspaceName
  maxSeconds.value = session.maxSeconds
  const variables = session.dynamicVariables
  return {
    token: session.token,
    userId: variables.user_id,
    // The server stores codes; the interviewer reads labels, as in a normal interview.
    dynamicVariables: { ...variables, role: labelFor('role', variables.role ?? ''), level: labelFor('level', variables.level ?? '') },
  }
}, 60)

const micOn = computed(() => status.value === 'connected' && !muted.value)
const orbSize = ref(240)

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
  if (mode.value === 'speaking') return 'Interviewer'
  if (status.value === 'connected') return 'Your turn'
  return 'Standby'
})

const caption = computed(() => {
  if (status.value === 'connecting') return 'Connecting…'
  if (mode.value === 'speaking') return 'Speaking…'
  if (micOn.value) return 'Listening for your answer'
  return 'Waiting for microphone'
})

const elapsed = ref(0)
const remaining = computed(() => Math.max(0, maxSeconds.value - elapsed.value))
const clock = computed(() => `${Math.floor(remaining.value / 60)}:${String(remaining.value % 60).padStart(2, '0')}`)
let ticker = 0
let nudged = false

watch(status, (value) => {
  if (value !== 'connected' || ticker) return
  ticker = window.setInterval(() => {
    elapsed.value += 1
    if (!nudged && remaining.value <= 45) {
      nudged = true
      nudge('Less than a minute of the warm-up is left. Finish the current answer, then close warmly and wish the candidate luck.')
    }
    if (remaining.value <= 0) void leave()
  }, 1000)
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
    void $fetch('/api/v1/attempts', {
      method: 'POST',
      body: { source: 'warmup', conversationId: id, workspaceId: workspaceId.value, questions: questions.value, transcript, elapsed: elapsed.value },
    }).catch(() => {})
    toast.success('Warm-up done. Good luck today.')
  }
  await navigateTo('/dashboard')
}

function setSizes() {
  orbSize.value = window.innerWidth < 720 ? 190 : 240
}

onMounted(() => {
  setSizes()
  window.addEventListener('resize', setSizes)
  void start()
})

onBeforeUnmount(() => {
  window.clearInterval(ticker)
  window.removeEventListener('resize', setSizes)
})
</script>

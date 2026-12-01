import type { VoiceConversation } from '@elevenlabs/client'

export interface VoiceSessionStart {
  token: string
  dynamicVariables: Record<string, string>
  userId?: string
}

/**
 * One ElevenLabs voice session, shared by the interview room and the coach room.
 * `agent` is how the other side's lines are labelled in the transcript.
 * `connect` fetches a token and the dynamic variables from the server.
 */
export function useVoiceSession<A extends string>(agent: A, connect: () => Promise<VoiceSessionStart>, maxLines = 40) {
  type Line = { from: 'you' | A, text: string }

  const status = ref<'idle' | 'connecting' | 'connected' | 'error'>('idle')
  const mode = ref<'speaking' | 'listening' | null>(null)
  const muted = ref(false)
  const level = ref(0)
  const error = ref('')
  const paused = ref(false)
  const lines = ref<Line[]>([]) as Ref<Line[]>
  const conversationId = ref('')
  let resumeUnmuted = false

  let session: VoiceConversation | null = null
  let meter = 0
  let stopped = false

  function stopMeter() {
    if (meter) {
      cancelAnimationFrame(meter)
      meter = 0
    }
    level.value = 0
  }

  function startMeter() {
    const tick = () => {
      if (!session) {
        return
      }
      level.value = mode.value === 'speaking' ? session.getOutputVolume() : session.getInputVolume()
      meter = requestAnimationFrame(tick)
    }
    tick()
  }

  async function start() {
    if (session || status.value === 'connecting') {
      return
    }
    stopped = false
    error.value = ''
    status.value = 'connecting'

    try {
      const { token, dynamicVariables, userId } = await connect()
      const { Conversation } = await import('@elevenlabs/client')
      const started = await Conversation.startSession({
        conversationToken: token,
        textOnly: false,
        userId,
        dynamicVariables,
        onModeChange: ({ mode: next }) => {
          mode.value = next
        },
        onMessage: ({ role, message }) => {
          const text = message.trim()
          if (!text) {
            return
          }
          lines.value = [...lines.value, { from: role === 'user' ? 'you' : agent, text }].slice(-maxLines)
        },
        onError: (message) => {
          error.value = message || 'The voice session disconnected.'
          status.value = 'error'
        },
        onDisconnect: () => {
          session = null
          stopMeter()
          mode.value = null
          if (status.value !== 'error') {
            status.value = 'idle'
          }
        },
      })

      if (stopped) {
        await started.endSession()
        return
      }
      session = started
      conversationId.value = started.getId()
      if (status.value !== 'error') {
        status.value = 'connected'
      }
      startMeter()
    } catch (caught) {
      if (stopped) {
        return
      }
      status.value = 'error'
      error.value = failureMessage(caught)
    }
  }

  async function end() {
    stopped = true
    const current = session
    session = null
    stopMeter()
    mode.value = null
    muted.value = false
    paused.value = false
    if (!current) {
      if (status.value === 'connecting') {
        status.value = 'idle'
      }
      return
    }
    await current.endSession()
  }

  function toggleMute() {
    if (!session || paused.value) {
      return
    }
    muted.value = !muted.value
    session.setMicMuted(muted.value)
  }

  /** Mute the microphone and freeze the room until the candidate continues. */
  function togglePause() {
    if (!session || status.value !== 'connected') {
      return
    }
    paused.value = !paused.value
    if (paused.value) {
      resumeUnmuted = !muted.value
      muted.value = true
      session.setMicMuted(true)
      return
    }
    if (resumeUnmuted) {
      muted.value = false
      session.setMicMuted(false)
    }
  }

  /** Tell the agent something without it being spoken as a user turn, e.g. "one minute left". */
  function nudge(text: string) {
    session?.sendContextualUpdate(text)
  }

  onBeforeUnmount(() => {
    void end()
  })

  return { status, mode, muted, paused, level, error, lines, conversationId, start, end, toggleMute, togglePause, nudge }
}

function failureMessage(caught: unknown) {
  if (caught instanceof DOMException && caught.name === 'NotAllowedError') {
    return 'Microphone access was blocked. Allow it in your browser to continue.'
  }
  if (typeof caught === 'object' && caught && 'statusCode' in caught) {
    const status = caught.statusCode
    const message = 'statusMessage' in caught && typeof caught.statusMessage === 'string' ? caught.statusMessage : ''
    if (status === 503) {
      return 'Voice sessions are not configured yet.'
    }
    if ((status === 409 || status === 429 || status === 404) && message) {
      return message
    }
  }
  return 'Could not connect. Try again in a moment.'
}

import type { CoachingSession } from '#shared/types/coaching'

/** A voice session shorter than this does not use up the interview's voice session. Matches the server. */
const countedVoiceSeconds = 60

/** The signed-in user's coaching sessions, oldest first, with helpers shared by History and Coaching. */
export function useCoaching() {
  const sessions = ref<CoachingSession[]>([])
  const pending = ref(true)

  async function load() {
    try {
      sessions.value = await $fetch<CoachingSession[]>('/api/v1/coaching')
    } catch {
      // Pages still work without coaching sessions.
    } finally {
      pending.value = false
    }
  }

  function forInterview(interviewId: string) {
    return sessions.value.filter((session: CoachingSession) => session.interviewId === interviewId)
  }

  function voiceUsed(interviewId: string) {
    return forInterview(interviewId).some((session: CoachingSession) => session.mode === 'voice' && session.durationSeconds >= countedVoiceSeconds)
  }

  /** Drop sessions locally, e.g. after their interview is deleted. */
  function forget(interviewId: string) {
    sessions.value = sessions.value.filter((session: CoachingSession) => session.interviewId !== interviewId)
  }

  /** Tick a takeaway off or on. Updates straight away and rolls back if the save fails. */
  async function setDone(sessionId: string, index: number, done: boolean) {
    const session = sessions.value.find((item: CoachingSession) => item.id === sessionId)
    if (!session) return
    const before = session.completedTakeaways
    session.completedTakeaways = done
      ? [...new Set([...before, index])]
      : before.filter((item: number) => item !== index)
    try {
      const result = await $fetch<{ completedTakeaways: number[] }>(`/api/v1/coaching/${sessionId}`, {
        method: 'PATCH',
        body: { index, done },
      })
      session.completedTakeaways = result.completedTakeaways
    } catch (caught) {
      session.completedTakeaways = before
      throw caught
    }
  }

  return { sessions, pending, load, forInterview, voiceUsed, forget, setDone }
}

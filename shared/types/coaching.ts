export interface CoachingLine {
  from: 'you' | 'coach'
  text: string
}

export type CoachingMode = 'voice' | 'text'

/** One coaching conversation about a scored interview, as the API returns it. */
export interface CoachingSession {
  id: string
  interviewId: string
  mode: CoachingMode
  transcript: CoachingLine[]
  takeaways: string[]
  /** Positions in `takeaways` the candidate has ticked off. */
  completedTakeaways: number[]
  durationSeconds: number
  createdAt: string
}

/** The interview a coaching session is about, for the chat's side panel. */
export interface CoachingContext {
  interviewId: string
  role: string
  level: string
  category: string
  createdAt: string
  summary: string
  scores: Array<{ name: string, value: number, note: string }>
  improvements: string[]
  voiceAvailable: boolean
}

/** What the browser needs to open a voice coaching session. */
export interface CoachingVoiceSession {
  token: string
  dynamicVariables: Record<string, string>
  maxSeconds: number
}

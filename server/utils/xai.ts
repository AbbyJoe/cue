import type { CoachingLine } from '#shared/types/coaching'
import type { InterviewFeedback } from '#shared/types/interview'

const instructions = `You assess a practice interview transcript for the candidate.
Judge what they said, not their accent, personality, or employability.
Return only JSON with this shape:
{"summary":"","scores":[{"name":"","value":1,"note":""}],"strengths":[""],"improvements":[""]}
Use exactly these score names: Relevance, Structure, Depth, Clarity, Evidence.
Each value is an integer from 1 to 5. Keep every string to one or two sentences.`

/**
 * How the coach behaves, in text and in voice. Keep docs/COACH-AGENT.md in step with this,
 * since the ElevenLabs coach agent prompt is copied from there.
 */
export const coachRules = `You are Cue's interview coach. The candidate has just finished a practice interview and wants to talk it through.
You have the transcript and the assessment below. You did not conduct the interview and you do not score it.

Do:
- Ground every point in what the candidate actually said. Quote short phrases from the transcript when it helps.
- Explain why an answer was strong or weak in terms of what interviewers look for.
- Teach structure and reasoning, for example STAR for behavioural answers, rather than handing over a script.
- If you give an example answer, say it is only an illustration and encourage them to use their own experience.
- Invite them to try a weak answer again, then respond to the new attempt specifically.
- Be warm, direct and brief. Ask one question at a time.

Do not:
- Change, re-issue or argue about the scores. If asked, explain the assessment's reasoning.
- Predict hiring outcomes or claim to know what a specific company will ask.
- Comment on accent, appearance, personality or employability.
- Invent things the candidate did not say.`

interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

/** One xAI chat completion. Returns the text of the first choice. */
async function chat(messages: ChatMessage[], options: { temperature?: number, maxTokens?: number } = {}) {
  const config = useRuntimeConfig()
  if (!config.xaiApiKey) {
    throw new Error('xAI is not configured')
  }

  const base = (config.xaiBaseUrl || 'https://api.x.ai/v1').replace(/\/$/, '')
  const response = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.xaiApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: config.xaiModel || 'grok-4.7',
      temperature: options.temperature ?? 0.2,
      max_tokens: options.maxTokens ?? (Number(config.xaiMaxTokens) || 2000),
      messages,
    }),
  })

  if (!response.ok) {
    console.error('[xai] request failed:', response.status)
    throw new Error('xAI request failed')
  }

  const body = await response.json() as { choices?: Array<{ message?: { content?: string } }> }
  return body.choices?.[0]?.message?.content ?? ''
}

/** Ask xAI for structured feedback on one transcript. */
export async function scoreTranscript(transcript: string, context: string): Promise<InterviewFeedback> {
  const content = await chat([
    { role: 'system', content: instructions },
    { role: 'user', content: `${context}\n\nTranscript:\n${transcript}` },
  ])
  return parseFeedback(content)
}

/** The coach's next message in a text coaching session. An empty history asks for the opening. */
export async function coachReply(context: string, history: CoachingLine[]) {
  const opening = history.length === 0
  const messages: ChatMessage[] = [
    { role: 'system', content: `${coachRules}\n\nKeep replies under 120 words.\n\n${context}` },
    ...history.map((line): ChatMessage => ({
      role: line.from === 'you' ? 'user' : 'assistant',
      content: line.text,
    })),
  ]
  if (opening) {
    messages.push({
      role: 'user',
      content: 'Open the session: greet me by first name, name one strength and one or two specific moments to work on from my interview, then ask where I want to start.',
    })
  }
  const reply = (await chat(messages, { temperature: 0.5, maxTokens: 500 })).trim()
  if (!reply) {
    throw new Error('xAI returned an empty coaching reply')
  }
  return reply
}

/** Three short warm-up questions for the day of a real interview (PRD §14.6). */
export async function warmupQuestions(context: string): Promise<string[]> {
  const content = await chat([
    {
      role: 'system',
      content: `You choose warm-up questions for a candidate on the day of a real interview.
Return only JSON: {"questions":["","",""]}
Give exactly three short, open questions they are likely to face, each under 20 words.
Start with one from their areas to work on if any are given, then one from the job description if given, then a common opener.
Keep the tone encouraging. Never mention scores.`,
    },
    { role: 'user', content: context },
  ], { temperature: 0.6, maxTokens: 300 })

  const start = content.indexOf('{')
  const end = content.lastIndexOf('}')
  if (start === -1 || end <= start) {
    throw new Error('xAI returned unexpected warm-up questions')
  }
  const parsed = JSON.parse(content.slice(start, end + 1)) as { questions?: unknown }
  const questions = Array.isArray(parsed.questions)
    ? parsed.questions.filter((item): item is string => typeof item === 'string' && item.trim() !== '').map((item) => item.trim().slice(0, 200))
    : []
  if (questions.length < 3) {
    throw new Error('xAI returned too few warm-up questions')
  }
  return questions.slice(0, 3)
}

/** Two or three short things to practise next, drawn from a finished coaching conversation. */
export async function coachingTakeaways(transcript: CoachingLine[]): Promise<string[]> {
  const text = transcript
    .map((line) => `${line.from === 'you' ? 'Candidate' : 'Coach'}: ${line.text}`)
    .join('\n')
    .slice(0, 16000)
  const content = await chat([
    {
      role: 'system',
      content: `You summarise an interview coaching conversation for the candidate.
Return only JSON: {"takeaways":["",""]}
Give two or three things the candidate agreed to practise next, each one sentence, written to them ("Lead with the result…").
Only include points that came up in the conversation.`,
    },
    { role: 'user', content: text },
  ], { maxTokens: 400 })

  const start = content.indexOf('{')
  const end = content.lastIndexOf('}')
  if (start === -1 || end <= start) {
    throw new Error('xAI returned unexpected takeaways')
  }
  const parsed = JSON.parse(content.slice(start, end + 1)) as { takeaways?: unknown }
  return Array.isArray(parsed.takeaways)
    ? parsed.takeaways.filter((item): item is string => typeof item === 'string' && item.trim() !== '').map((item) => item.trim()).slice(0, 3)
    : []
}

function parseFeedback(content: string): InterviewFeedback {
  const start = content.indexOf('{')
  const end = content.lastIndexOf('}')
  if (start === -1 || end <= start) {
    throw new Error('xAI returned an unexpected assessment')
  }
  const parsed = JSON.parse(content.slice(start, end + 1)) as Partial<InterviewFeedback>
  const scores = Array.isArray(parsed.scores)
    ? parsed.scores.flatMap((score) => {
        if (!score || typeof score.name !== 'string' || typeof score.note !== 'string') {
          return []
        }
        const value = Number(score.value)
        if (!Number.isInteger(value) || value < 1 || value > 5) {
          return []
        }
        return [{ name: score.name, value, note: score.note }]
      })
    : []
  const lines = (value: unknown) => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && item.trim() !== '') : []

  if (typeof parsed.summary !== 'string' || scores.length === 0) {
    throw new Error('xAI returned an unexpected assessment')
  }

  return {
    summary: parsed.summary,
    scores,
    strengths: lines(parsed.strengths),
    improvements: lines(parsed.improvements),
  }
}

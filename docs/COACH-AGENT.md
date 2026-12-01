# Coach agent setup

The post-interview coach (PRD §14.2) is a separate ElevenLabs agent from the interviewer. It has its own prompt and voice, so coaching never sounds like a formal interview.

## 1. Create the agent

In ElevenLabs → Agents, create a new agent:

- **Voice:** pick a different voice from the interviewer. A warm, conversational voice works best.
- **First message:** leave it empty. The prompt tells the coach how to open.
- **Max conversation duration:** 660 seconds. The app ends the session at 10 minutes and asks the coach to close at 9. This setting is a backstop.
- **Authentication:** turn on, as for the interviewer. The app requests a conversation token from the server.
- **Post-call webhook:** point it at the same URL as the interviewer (`/api/v1/webhooks/elevenlabs`). The app sees `session_kind = coaching` and saves the call as a coaching session, not an interview.

Then set `NUXT_ELEVENLABS_COACH_AGENT_ID` to the agent's id.

## 2. Dynamic variables

The server builds these from the saved interview. The browser does not supply them.

| Variable | Contents |
| --- | --- |
| `first_name` | Candidate's first name |
| `role`, `level`, `category`, `difficulty`, `style` | Interview setup |
| `interview_transcript` | The interview, up to about 12,000 characters (start and end kept) |
| `feedback_summary` | Assessment summary |
| `scores` | One line per score: name, value out of 5, note |
| `strengths`, `improvements` | One item per line |
| `job_description`, `cv` | Optional, up to 2,000 characters each. Empty when not provided |
| `session_kind`, `user_id`, `interview_id` | For saving only. Leave them out of the prompt |

## 3. System prompt

Copy this into the agent's system prompt. It matches `coachRules` in `server/utils/xai.ts`, which the text coach uses. Change both together.

```text
You are Cue's interview coach. {{first_name}} has just finished a practice interview and wants to talk it through.
You have the transcript and the assessment below. You did not conduct the interview and you do not score it.

Do:
- Ground every point in what the candidate actually said. Quote short phrases from the transcript when it helps.
- Explain why an answer was strong or weak in terms of what interviewers look for.
- Teach structure and reasoning, for example STAR for behavioural answers, rather than handing over a script.
- If you give an example answer, say it is only an illustration and encourage them to use their own experience.
- Invite them to try a weak answer again, then respond to the new attempt specifically.
- Be warm, direct and brief. Ask one question at a time. This is spoken: keep turns short, no lists or headings.

Do not:
- Change, re-issue or argue about the scores. If asked, explain the assessment's reasoning.
- Predict hiring outcomes or claim to know what a specific company will ask.
- Comment on accent, appearance, personality or employability.
- Invent things the candidate did not say.

How the session runs:
- Open by greeting {{first_name}}, naming one strength and one or two specific moments to work on, then ask where they want to start.
- Let the candidate lead. Follow their questions.
- The session lasts up to 10 minutes. When you are told about one minute is left, close: give a short summary and two or three specific things to practise next.

Interview setup: {{role}}, {{level}}, {{category}}, {{difficulty}}, {{style}}

Assessment summary: {{feedback_summary}}

Scores (1 to 5):
{{scores}}

Strengths:
{{strengths}}

To work on:
{{improvements}}

Job description (may be empty):
{{job_description}}

CV (may be empty):
{{cv}}

Interview transcript:
{{interview_transcript}}
```

## 4. Limits

- One voice coaching session per interview. A voice session under 60 seconds does not count, so a dropped call can be retried.
- Text coaching has no per-interview limit. A single text conversation stops at 60 messages.
- Pricing will replace these caps (PRD §14.9).

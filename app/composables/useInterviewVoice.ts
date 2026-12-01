import type { CaseStudy } from '~/data/cases'
import type { InterviewSetup, NegotiationDetails } from '~/utils/interview'
import { labelFor } from '~/utils/interview'

export interface TranscriptLine {
  from: 'you' | 'interviewer'
  text: string
}

export interface InterviewContext {
  targetRole?: string
  goals?: string
  jobDescription?: string
  cv?: string
  workspaceId?: string
  negotiation?: NegotiationDetails
  caseStudy?: CaseStudy | null
}

/**
 * Opens one ElevenLabs voice session for this interview setup.
 * The agent prompt can read {{role}}, {{level}}, {{category}}, {{difficulty}}, {{duration}}, {{style}},
 * {{target_role}}, {{goals}}, {{job_description}}, {{cv}}, the salary_* and case_* variables, and
 * {{session_kind}} / {{warmup_questions}} (see docs/INTERVIEWER-AGENT.md).
 * ElevenLabs rejects a session that leaves out a variable the prompt uses, so every variable is
 * always sent, empty when it does not apply.
 * user_id and workspace_id are only so the webhook can save the result. Leave them out of the prompt.
 */
export function useInterviewVoice(
  setup: MaybeRefOrGetter<InterviewSetup>,
  context: MaybeRefOrGetter<InterviewContext> = {},
) {
  return useVoiceSession('interviewer', async () => {
    const current = toValue(setup)
    const extra = toValue(context)
    const userId = (await useSupabase()?.auth.getUser())?.data.user?.id
    const { token } = await $fetch<{ token: string }>('/api/v1/interviews/session', { method: 'POST' })
    return {
      token,
      userId,
      dynamicVariables: {
        ...interviewVariables({
          role: labelFor('role', current.role),
          level: labelFor('level', current.level),
          category: labelFor('category', current.category),
          difficulty: labelFor('difficulty', current.difficulty),
          duration: labelFor('duration', current.duration),
          style: labelFor('style', current.style),
          target_role: (extra.targetRole ?? '').slice(0, 200),
          goals: (extra.goals ?? '').slice(0, 1000),
          job_description: (extra.jobDescription ?? '').slice(0, 2000),
          cv: (extra.cv ?? '').slice(0, 4000),
        }),
        ...negotiationVariables(current.category === 'salary' ? extra.negotiation : undefined),
        ...caseVariables(current.category === 'case' ? extra.caseStudy : null),
        ...(extra.workspaceId ? { workspace_id: extra.workspaceId } : {}),
        ...(userId ? { user_id: userId } : {}),
      },
    }
  })
}

/** The base interview variables, plus the mode fields every session must carry. */
export function interviewVariables(base: Record<string, string>, kind: 'interview' | 'warmup' = 'interview', warmupQuestions = '') {
  return { ...base, session_kind: kind, warmup_questions: warmupQuestions }
}

export function negotiationVariables(details?: NegotiationDetails) {
  return {
    salary_target: details?.target ?? '',
    salary_offer: details?.offer ?? '',
    salary_currency: details?.currency ?? '',
    salary_other: details?.other ?? '',
  }
}

export function caseVariables(caseStudy?: CaseStudy | null) {
  return {
    case_title: caseStudy?.title ?? '',
    case_prompt: caseStudy?.prompt ?? '',
    case_facts: caseStudy ? caseStudy.facts.map((fact) => `- ${fact}`).join('\n') : '',
    case_strong_answer: caseStudy?.strongAnswer ?? '',
  }
}

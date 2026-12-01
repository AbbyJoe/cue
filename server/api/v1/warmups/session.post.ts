import { planWarmup, warmupSeconds } from '../../../utils/attempts'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

/**
 * POST /api/v1/warmups/session with { workspaceId? }
 * A token for a five-minute warm-up with the interviewer agent, plus its three questions.
 * The agent runs it in warm-up mode (session_kind = warmup): Guided, encouraging, no score.
 */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const body = await readBody(event)

  const { elevenlabsApiKey, elevenlabsAgentId } = useRuntimeConfig(event)
  if (!elevenlabsApiKey || !elevenlabsAgentId) {
    throw createError({ statusCode: 503, statusMessage: 'Voice sessions are not configured.' })
  }
  const admin = serviceSupabase()
  if (!admin) {
    throw createError({ statusCode: 503, statusMessage: 'Practice storage is not configured.' })
  }

  const workspaceId = typeof body?.workspaceId === 'string' && uuid.test(body.workspaceId) ? body.workspaceId : null
  const [plan, response] = await Promise.all([
    planWarmup(admin, user.id, workspaceId),
    fetch(`https://api.elevenlabs.io/v1/convai/conversation/token?agent_id=${encodeURIComponent(elevenlabsAgentId)}`, {
      headers: { 'xi-api-key': elevenlabsApiKey },
    }),
  ])
  if (!response.ok) {
    console.error('[elevenlabs] warm-up token request failed:', response.status)
    throw createError({ statusCode: 502, statusMessage: 'Could not start the warm-up.' })
  }
  const token = (await response.json() as { token?: string }).token
  if (!token) {
    throw createError({ statusCode: 502, statusMessage: 'Could not start the warm-up.' })
  }

  // Every variable the interviewer prompt can reference, so ElevenLabs accepts the session.
  const dynamicVariables: Record<string, string> = {
    session_kind: 'warmup',
    warmup_questions: plan.questions.map((question, index) => `${index + 1}. ${question}`).join('\n'),
    role: plan.role,
    level: plan.level,
    category: 'Warm-up',
    difficulty: 'Guided',
    duration: '5 minutes',
    style: 'Friendly recruiter',
    target_role: plan.targetRole,
    goals: plan.goals,
    job_description: plan.jobDescription,
    cv: '',
    salary_target: '',
    salary_offer: '',
    salary_currency: '',
    salary_other: '',
    case_title: '',
    case_prompt: '',
    case_facts: '',
    case_strong_answer: '',
    user_id: user.id,
    ...(plan.workspaceId ? { workspace_id: plan.workspaceId } : {}),
  }

  return {
    token,
    dynamicVariables,
    questions: plan.questions,
    workspaceName: plan.workspaceName,
    maxSeconds: warmupSeconds,
  }
})

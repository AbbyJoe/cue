export interface SelectOption {
  label: string
  value: string
  group?: string
  disabled?: boolean
}

export interface InterviewSetup {
  role: string
  level: string
  category: string
  difficulty: string
  duration: string
  style: string
}

export const roles: SelectOption[] = [
  { label: 'Frontend engineering', value: 'frontend', group: 'Technology' },
  { label: 'Backend engineering', value: 'backend', group: 'Technology' },
  { label: 'Full-stack engineering', value: 'fullstack', group: 'Technology' },
  { label: 'Product management', value: 'product-management', group: 'Technology' },
  { label: 'Product design', value: 'product-design', group: 'Technology' },
  { label: 'Data analytics', value: 'data-analytics', group: 'Technology' },
  { label: 'Data science', value: 'data-science', group: 'Technology' },
  { label: 'Quality assurance', value: 'quality-assurance', group: 'Technology' },
  { label: 'DevOps and cloud', value: 'devops', group: 'Technology' },
  { label: 'Cybersecurity', value: 'cybersecurity', group: 'Technology' },
  { label: 'Technical project management', value: 'technical-project-management', group: 'Technology' },
  { label: 'Consulting', value: 'consulting', group: 'Business' },
  { label: 'Marketing', value: 'marketing', group: 'Business' },
  { label: 'Sales', value: 'sales', group: 'Business' },
  { label: 'Operations', value: 'operations', group: 'Business' },
  { label: 'Finance', value: 'finance', group: 'Business' },
  { label: 'Human resources', value: 'human-resources', group: 'Business' },
  { label: 'Customer success', value: 'customer-success', group: 'Business' },
  { label: 'General management', value: 'general-management', group: 'Business' },
]

export const levels: SelectOption[] = [
  { label: 'Entry-level', value: 'entry' },
  { label: 'Junior', value: 'junior' },
  { label: 'Mid-level', value: 'mid' },
  { label: 'Senior', value: 'senior' },
  { label: 'Lead / Principal', value: 'lead' },
]

export const difficulties: SelectOption[] = [
  { label: 'Guided', value: 'guided' },
  { label: 'Standard', value: 'standard' },
  { label: 'Challenging', value: 'challenging' },
  { label: 'Extreme', value: 'extreme' },
]

export const durations: SelectOption[] = [
  { label: '5 minutes', value: '5' },
  { label: '10 minutes', value: '10', disabled: true },
  { label: '15 minutes', value: '15', disabled: true },
  { label: '20 minutes', value: '20', disabled: true },
  { label: '30 minutes', value: '30', disabled: true },
]

/** Case interviews need at least 15 minutes (PRD §14.7), so they unlock with 15-minute sessions. */
export const caseMinimumMinutes = 15
const longSessionsOpen = durations.some((option) => Number(option.value) >= caseMinimumMinutes && !option.disabled)

export const categories: SelectOption[] = [
  { label: 'General and HR', value: 'general' },
  { label: 'Behavioural', value: 'behavioural' },
  { label: 'Role-specific', value: 'technical' },
  { label: 'Leadership', value: 'leadership' },
  { label: 'Mixed', value: 'mixed' },
  { label: 'Salary negotiation', value: 'salary' },
  { label: longSessionsOpen ? 'Case interview' : 'Case interview (needs 15 min)', value: 'case', disabled: !longSessionsOpen },
]

/** Roles where a case interview is a common part of the process. Others can still choose it. */
export const caseRoles = ['consulting', 'product-management', 'operations', 'finance', 'general-management']

/** Optional details for a salary negotiation. Sent to the interviewer and the scorer; never required. */
export interface NegotiationDetails {
  target: string
  offer: string
  currency: string
  other: string
}

export const emptyNegotiation: NegotiationDetails = { target: '', offer: '', currency: '', other: '' }

export const styles: SelectOption[] = [
  { label: 'Friendly recruiter', value: 'friendly' },
  { label: 'Specialist interviewer', value: 'technical-interviewer' },
  { label: 'Hiring manager', value: 'hiring-manager' },
  { label: 'Challenging interviewer', value: 'challenging' },
  { label: 'Extreme interviewer', value: 'extreme' },
]

export const defaultSetup: InterviewSetup = {
  role: 'frontend',
  level: 'senior',
  category: 'technical',
  difficulty: 'standard',
  duration: '5',
  style: 'technical-interviewer',
}

const groups = {
  role: roles,
  level: levels,
  category: categories,
  difficulty: difficulties,
  duration: durations,
  style: styles,
}

export function labelFor(group: keyof typeof groups, value: string) {
  const label = groups[group].find((option) => option.value === value)?.label ?? value
  // The lock note belongs in the picker, not in saved interviews or summaries.
  return label.replace(/ \(needs \d+ min\)$/, '')
}

const previousLabels: Record<string, string> = {
  Technical: 'technical',
  'Professional technical interviewer': 'technical-interviewer',
}

export function valueFor(group: keyof typeof groups, label: string) {
  return groups[group].find((option) => option.label === label)?.value ?? previousLabels[label]
}

export function readSetup(query: Record<string, unknown>): InterviewSetup {
  const setup = { ...defaultSetup }

  for (const key of Object.keys(groups) as Array<keyof typeof groups>) {
    const raw = query[key]
    const value = Array.isArray(raw) ? raw[0] : raw
    if (typeof value === 'string' && groups[key].some((option) => option.value === value && !option.disabled)) {
      setup[key] = value
    }
  }

  // A case interview shorter than the minimum is not a fair case; give it the minimum length.
  if (setup.category === 'case' && Number(setup.duration) < caseMinimumMinutes) {
    setup.duration = String(caseMinimumMinutes)
  }

  return setup
}

/** Negotiation details carried in the interview link as salary_target, salary_offer, and so on. */
export function readNegotiation(query: Record<string, unknown>): NegotiationDetails {
  const read = (key: string, max: number) => {
    const raw = query[key]
    const value = Array.isArray(raw) ? raw[0] : raw
    return typeof value === 'string' ? value.trim().slice(0, max) : ''
  }
  return {
    target: read('salary_target', 80),
    offer: read('salary_offer', 80),
    currency: read('salary_currency', 12),
    other: read('salary_other', 300),
  }
}

export function negotiationQuery(details: NegotiationDetails) {
  const entries = Object.entries({
    salary_target: details.target,
    salary_offer: details.offer,
    salary_currency: details.currency,
    salary_other: details.other,
  }).filter(([, value]) => value.trim())
  return Object.fromEntries(entries)
}

export function setupQuery(setup: InterviewSetup) {
  return { ...setup }
}

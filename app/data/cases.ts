/**
 * Case interviews (PRD §14.7). The candidate sees only `prompt`.
 * `facts` go to the interviewer, who shares them only when asked, as in a real case.
 */
export interface CaseStudy {
  id: string
  title: string
  industry: string
  /** Levels this case suits. */
  levels: string[]
  prompt: string
  facts: string[]
  /** What a strong answer covers, for the interviewer and the scorer. Never shown to the candidate. */
  strongAnswer: string
}

export const cases: CaseStudy[] = [
  {
    id: 'coffee-chain-profits',
    title: 'Falling profits at a coffee chain',
    industry: 'Retail',
    levels: ['entry', 'junior', 'mid'],
    prompt: 'A coffee chain with 120 shops has seen profit fall 20% over the last year, while revenue stayed flat. The CEO wants to know why, and what to do about it.',
    facts: [
      'Revenue is flat at about $60m a year.',
      'Milk and coffee bean costs rose 18% over the year.',
      'Staff costs are unchanged. Rent rose 3%.',
      'Average price per drink has not changed in two years.',
      'Two competitors raised prices by about 8% last spring.',
      'Customer numbers per shop are steady.',
    ],
    strongAnswer: 'Splits profit into revenue and costs, notices revenue is flat so costs drive the fall, finds ingredient costs as the main driver, and recommends a measured price rise (supported by competitor moves and steady demand) plus supplier negotiation, with a risk check on customer loss.',
  },
  {
    id: 'gym-expansion',
    title: 'Should a gym chain open in a new city?',
    industry: 'Consumer services',
    levels: ['junior', 'mid', 'senior'],
    prompt: 'A profitable gym chain is considering opening its first five gyms in a new city of 2 million people. Should it?',
    facts: [
      'Each gym costs about $1.5m to open and needs 2,000 members to break even.',
      'Monthly membership is $45. Current gyms average 2,600 members.',
      'About 15% of adults in the new city have a gym membership; the chain\'s home city is 18%.',
      'Two large competitors already operate 30 gyms in the new city, mostly low-cost.',
      'The chain\'s members rate classes and coaching highly; price is not why they join.',
    ],
    strongAnswer: 'Builds a market-size estimate, checks break-even against likely membership, weighs competition and differentiation (premium classes against low-cost rivals), and gives a clear recommendation, for example a smaller pilot of one or two gyms with success criteria.',
  },
  {
    id: 'app-subscriptions',
    title: 'Low conversion to paid subscriptions',
    industry: 'Software',
    levels: ['mid', 'senior', 'lead'],
    prompt: 'A language-learning app has 4 million monthly users, but only 2% pay for a subscription. Competitors convert around 5%. How would you raise conversion?',
    facts: [
      'Most users quit within the first 10 days.',
      'Users who finish 7 lessons in their first week convert at 9%.',
      'The paywall appears on day 1, before the first lesson ends.',
      'The subscription is $12.99 a month or $79.99 a year.',
      'About 60% of users are on Android, where conversion is half that of iOS.',
    ],
    strongAnswer: 'Breaks conversion into the user journey (activation, engagement, paywall, price), uses the 7-lesson signal to focus on early engagement, questions the day-1 paywall, looks at the Android gap, and proposes testable changes with a way to measure them.',
  },
  {
    id: 'hospital-wait-times',
    title: 'Long waits in a hospital emergency department',
    industry: 'Healthcare',
    levels: ['mid', 'senior', 'lead'],
    prompt: 'A city hospital\'s emergency department has average waits of 5 hours, against a target of 4. The hospital board asks you to find the causes and recommend changes.',
    facts: [
      'Patient arrivals are steady at about 250 a day, peaking from 10am to 2pm.',
      'Time from arrival to first assessment averages 40 minutes.',
      'Patients needing admission wait an average of 2.5 hours for a ward bed.',
      'Most beds on wards are freed after 3pm, when discharges are signed off.',
      'Staffing is at planned levels.',
    ],
    strongAnswer: 'Maps the patient flow end to end, spots that the bottleneck is downstream (waiting for ward beds, driven by late discharges) rather than the front door, and recommends earlier discharges and bed management, with the expected effect on the average wait.',
  },
]

/** A case suited to this level, chosen at random so repeat sessions vary. */
export function pickCase(level: string): CaseStudy {
  const suited = cases.filter((item) => item.levels.includes(level))
  const pool = suited.length ? suited : cases
  return pool[Math.floor(Math.random() * pool.length)]!
}

// Short lines built from the facts in portfolio.ts, so the same fact is never typed twice.
import { portfolio, type Experience, type ProjectId, type ProofId } from './portfolio.ts'

const P = portfolio

/** Years a job covers, e.g. "2025–2026", taken from its period. */
export function years(job: Pick<Experience, 'period'>) {
  const ys = (job.period.match(/\d{4}/g) ?? []).map(Number)
  if (!ys.length) return ''
  const a = Math.min(...ys)
  const b = Math.max(...ys)
  return a === b ? String(a) : `${a}–${b}`
}

/** All employers' years together, e.g. "2023–2026". */
export function careerYears() {
  return years({ period: P.experience.map((e) => e.period).join(' ') })
}

/** The latest job: the one with the latest year in its period. */
export const latestJob = [...P.experience].sort((a, b) => {
  const last = (e: Experience) => Math.max(...(e.period.match(/\d{4}/g) ?? ['0']).map(Number))
  return last(b) - last(a)
})[0]

/** One line of proof under the headline: latest job, degree, certification. */
export const proofLine: string[] = [
  `${latestJob.title}, ${latestJob.short} (${years(latestJob)})`,
  `${P.education[0].short}, ${P.education[0].school}`,
  P.certification.short,
]

/** Experience opens on the latest job on every route (owner's rule). */
export const firstJobFor = () => latestJob.id

/** Display names for the work that skills link to. */
export const PROOF_LABEL: Record<ProofId, string> = {
  'liberty-mutual': P.experience[0].company,
  kireeti: P.experience[1].company,
  bajaj: P.experience[2].company,
  stockAssistant: P.projects.stockAssistant.name,
  faceDetection: P.projects.faceDetection.short,
  aws: 'AWS certification',
}
export const PROOF_IDS = Object.keys(PROOF_LABEL) as ProofId[]

/** The work a skill is linked to, only from the file's connections list. */
export const proofsFor = (skill: string): ProofId[] => PROOF_IDS.filter((id) => (P.connections[id] ?? []).includes(skill))

/** Skills related to a selected one: those linked to the same work, or, for a skill with no link, its group. */
export function relatedSkills(skill: string): string[] {
  const proofs = proofsFor(skill)
  const out = new Set<string>()
  if (proofs.length) for (const id of proofs) for (const s of P.connections[id]) out.add(s)
  else for (const s of P.skills.find((g) => g.items.includes(skill))?.items ?? []) out.add(s)
  out.delete(skill)
  return [...out]
}

export const skillCount = P.skills.reduce((n, g) => n + g.items.length, 0)

export const PROJECT_IDS: ProjectId[] = ['stockAssistant', 'faceDetection']
export const projectBySlug = (slug: string | null) => PROJECT_IDS.find((id) => P.projects[id].slug === slug) ?? null

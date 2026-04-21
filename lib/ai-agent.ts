import Anthropic from '@anthropic-ai/sdk'
import { SCORING_CRITERIA, MARGIN_RULES } from './constants'
import type { AIAnalysisResponse, QualScorecard, DiscoverySummary } from '@/types'

const client = new Anthropic()

// ─── Master RFP analysis prompt ───────────────────────────────────────────────
export async function analyseRFP(
  rfpText: string,
  opportunityMeta: { client: string; ref: string; sector: string; estimated_value: string; deadline: string }
): Promise<AIAnalysisResponse> {

  const criteriaList = SCORING_CRITERIA.map(
    c => `{"category":"${c.category}","criterion":"${c.criterion}","weight":${c.weight}}`
  ).join(',\n    ')

  const prompt = `You are the Emaratech pre-sales AI agent — a governed pricing and pre-sales intelligence platform for a UAE technology consultancy. You are not a chatbot. You produce structured, accurate, professional analysis that goes directly into a procurement workflow.

Analyse the following RFP and return ONLY a raw JSON object — no markdown fences, no preamble, no explanation. The JSON must exactly match the schema below.

OPPORTUNITY CONTEXT:
- Client: ${opportunityMeta.client}
- Reference: ${opportunityMeta.ref}
- Sector: ${opportunityMeta.sector}
- Estimated value: ${opportunityMeta.estimated_value}
- Deadline: ${opportunityMeta.deadline}

RFP TEXT:
${rfpText.slice(0, 4000)}

SCORING CRITERIA (score each 1–5 based on RFP signals and Emaratech's known capabilities in Oracle APEX, Umbraco, UAEPASS, UAE government digital projects):
${criteriaList}

SCORING RULES:
- Score 1–5. Weighted score = (score / 5) × weight. Total weighted score = sum of all weighted scores.
- Decision: ≥80% = Proceed, 60–79% = Proceed with Caution, <60% = Reject.
- UAE government client = strong strategic alignment signal.
- Oracle APEX + Umbraco = strong capability match signal.
- UAEPASS = familiar integration, moderate effort.
- Be honest — flag genuine risks. Do not inflate scores.

MARGIN FLOOR: ${MARGIN_RULES.ABSOLUTE_FLOOR * 100}% absolute minimum on all tiers.

Return this exact JSON structure:
{
  "summary": {
    "client": "string",
    "ref": "string",
    "sector": "string",
    "deadline": "string — extract from RFP or use provided",
    "est_value": "string — formatted AED amount",
    "key_requirements": ["string — max 8 items, each max 12 words"],
    "tech_stack_mentioned": ["string — technologies named in RFP"],
    "risks_identified": ["string — max 5 genuine risks, each max 15 words"],
    "evaluation_criteria": [{"name":"string","weight":"string"}]
  },
  "scorecard": {
    "total_weighted_score": <number 0-100>,
    "avg_raw_score": <number 1.0-5.0, one decimal>,
    "low_scoring_count": <integer — count of criteria scored below 3>,
    "decision": "Proceed" | "Proceed with Caution" | "Reject",
    "rationale": "2 sentences. Specific to this RFP and Emaratech's capabilities. Professional tone.",
    "criteria": [
      ${criteriaList.replace(/\{/g, '{"category":"...","criterion":"...","weight":N,"score":<1-5>,"weighted_score":<score/5*weight, 2dp>,"comment":"max 10 words specific to this RFP"}').slice(0, 200)}
      ... one object per criterion following the pattern above
    ],
    "category_averages": [
      {"name":"Strategic Alignment","avg":<1.0-5.0>},
      {"name":"Client & Stakeholder","avg":<1.0-5.0>},
      {"name":"Business & Financial","avg":<1.0-5.0>},
      {"name":"Technical Feasibility","avg":<1.0-5.0>},
      {"name":"Delivery Capability","avg":<1.0-5.0>},
      {"name":"Risk & Governance","avg":<1.0-5.0>}
    ],
    "risk_flags": ["string — only include if genuinely flagged by scoring, max 3 items"]
  },
  "architecture_hints": {
    "tech_stack": "string — proposed stack based on RFP requirements",
    "hosting": "string — inferred from RFP",
    "key_integrations": "string — comma-separated list",
    "security_requirements": "string — key security standards mentioned",
    "delivery_timeline": "string — from RFP or estimated",
    "cyber_route": "sister" | "vendor" | "dual"
  },
  "proposal_sections": [
    {"title":"Executive summary","draft":"3 sentences. Professional, specific to this RFP. Sounds like an experienced UAE government technology consultancy."},
    {"title":"Technical approach","draft":"3 sentences. Specific technologies, methodology, key differentiators relevant to this RFP scope."},
    {"title":"Team & credentials","draft":"3 sentences. Relevant roles, UAE government project experience, certifications."},
    {"title":"Delivery plan","draft":"3 sentences. Phases, milestones, hypercare, governance structure."}
  ]
}`

  const response = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 2000,
    messages: [{ role: 'user', content: prompt }],
  })

  const raw = response.content.map(b => ('text' in b ? b.text : '')).join('')
  const clean = raw.replace(/```json|```/g, '').trim()

  try {
    return JSON.parse(clean) as AIAnalysisResponse
  } catch {
    throw new Error(`AI response parse failed. Raw: ${clean.slice(0, 200)}`)
  }
}

// ─── Architecture-aware cost estimation prompt ────────────────────────────────
export async function generateCostEstimate(
  rfpText: string,
  architecture: { tech_stack: string; hosting: string; key_integrations: string; delivery_timeline: string }
): Promise<{
  development: { label: string; days: number; rate: number }[]
  infrastructure: { label: string; amount: number; type: 'one_time' | 'recurring' }[]
  support: { label: string; amount: number; type: 'one_time' | 'recurring' }[]
  procurement: { label: string; amount: number; type: 'one_time' | 'recurring'; vendor_note: string }[]
}> {
  const prompt = `You are Emaratech's estimation engine. Based on the architecture and RFP, generate realistic effort and cost estimates.

ARCHITECTURE: ${JSON.stringify(architecture)}
RFP EXCERPT: ${rfpText.slice(0, 1500)}

RATE CARD (AED/day fully loaded):
- Frontend developer: 1050
- Backend / Umbraco developer: 1050
- Oracle APEX developer: 1050
- QA engineer: 820
- DevOps engineer: 975
- Project manager: 1125
- Solution architect: 1265
- Identity/security engineer: 1265

Return ONLY raw JSON:
{
  "development": [
    {"label":"string — role or workstream","days":<integer>,"rate":<integer AED/day>}
  ],
  "infrastructure": [
    {"label":"string","amount":<integer AED>,"type":"one_time" | "recurring"}
  ],
  "support": [
    {"label":"string","amount":<integer AED>,"type":"one_time" | "recurring"}
  ],
  "procurement": [
    {"label":"string","amount":<integer AED>,"type":"one_time" | "recurring","vendor_note":"string — what this is"}
  ]
}`

  const response = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1000,
    messages: [{ role: 'user', content: prompt }],
  })

  const raw = response.content.map(b => ('text' in b ? b.text : '')).join('')
  const clean = raw.replace(/```json|```/g, '').trim()
  return JSON.parse(clean)
}

// ─── Proposal section refinement ──────────────────────────────────────────────
export async function refineProposalSection(
  sectionTitle: string,
  currentDraft: string,
  instruction: string,
  rfpContext: string
): Promise<string> {
  const response = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 500,
    messages: [{
      role: 'user',
      content: `You are a senior pre-sales writer for a UAE government technology consultancy. Refine this proposal section.

SECTION: ${sectionTitle}
INSTRUCTION: ${instruction}
RFP CONTEXT: ${rfpContext.slice(0, 500)}

CURRENT DRAFT:
${currentDraft}

Return ONLY the refined text — no labels, no preamble. Professional, specific, UAE government tone.`,
    }],
  })

  return response.content.map(b => ('text' in b ? b.text : '')).join('').trim()
}

// ─── Bid/No-bid quick check ───────────────────────────────────────────────────
export async function quickBidCheck(rfpText: string): Promise<{
  recommendation: 'Bid' | 'No Bid' | 'Conditional'
  confidence: number
  top_reason: string
  watch_points: string[]
}> {
  const response = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 300,
    messages: [{
      role: 'user',
      content: `Emaratech is a UAE technology consultancy specialising in Oracle APEX, Umbraco CMS, UAEPASS integration, and UAE government digital projects. Assess this RFP in 5 seconds.

RFP: ${rfpText.slice(0, 800)}

Return ONLY raw JSON:
{"recommendation":"Bid"|"No Bid"|"Conditional","confidence":<0-100>,"top_reason":"max 15 words","watch_points":["max 3 items, each max 12 words"]}`,
    }],
  })

  const raw = response.content.map(b => ('text' in b ? b.text : '')).join('')
  return JSON.parse(raw.replace(/```json|```/g, '').trim())
}

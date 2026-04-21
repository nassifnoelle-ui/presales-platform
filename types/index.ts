// ─── Core entities ───────────────────────────────────────────────────────────

export type OpportunityStatus =
  | 'discovery'
  | 'qualification'
  | 'architecture'
  | 'cost_inputs'
  | 'pricing'
  | 'approval'
  | 'proposal'
  | 'won'
  | 'lost'
  | 'no_go'

export type CyberRoute = 'sister' | 'vendor' | 'dual'

export type QuoteTier = 'lean' | 'standard' | 'premium'

export type UserRole =
  | 'presales'
  | 'presales_manager'
  | 'solution_architect'
  | 'hr_admin'
  | 'finance_director'
  | 'sales_manager'
  | 'gm'
  | 'cfo'
  | 'super_admin'
  | 'sister_company'

// ─── Opportunity ─────────────────────────────────────────────────────────────

export interface Opportunity {
  id: string
  ref: string
  name: string
  client: string
  sector: string
  estimated_value: number
  deadline: string
  sales_manager: string
  status: OpportunityStatus
  rfp_text?: string
  created_by: string
  created_at: string
  updated_at: string
}

// ─── Discovery output ─────────────────────────────────────────────────────────

export interface DiscoverySummary {
  client: string
  ref: string
  sector: string
  deadline: string
  est_value: string
  key_requirements: string[]
  tech_stack_mentioned: string[]
  risks_identified: string[]
  evaluation_criteria: { name: string; weight: string }[]
}

// ─── Qualification (24-criterion scoring model) ───────────────────────────────

export interface QualCriterion {
  category: string
  criterion: string
  score: number          // 1–5
  weight: number         // percentage weight
  weighted_score: number // score/5 × weight
  comment: string
}

export interface QualScorecard {
  total_weighted_score: number    // 0–100
  avg_raw_score: number           // 1–5
  low_scoring_count: number       // criteria scored < 3
  decision: 'Proceed' | 'Proceed with Caution' | 'Reject'
  rationale: string
  criteria: QualCriterion[]
  category_averages: { name: string; avg: number }[]
  risk_flags: string[]
}

// ─── Architecture ─────────────────────────────────────────────────────────────

export interface ArchitectureDefinition {
  opportunity_id: string
  tech_stack: string
  hosting: string
  key_integrations: string
  security_requirements: string
  cyber_route: CyberRoute
  delivery_timeline: string
  input_deadline: string
  solution_architect: string
  notes: string
  signed_off: boolean
  signed_off_at?: string
  signed_off_by?: string
}

// ─── Team cost inputs ─────────────────────────────────────────────────────────

export type TeamKey = 'infrastructure' | 'procurement' | 'cybersecurity' | 'hr' | 'support' | 'development'

export interface CostLineItem {
  label: string
  amount: number
  type: 'one_time' | 'recurring'
  notes?: string
}

export interface TeamInput {
  opportunity_id: string
  team: TeamKey
  submitted: boolean
  submitted_at?: string
  submitted_by?: string
  items: CostLineItem[]
  total: number
  notes: string
}

export interface CyberDualTrack {
  sister_items: CostLineItem[]
  vendor_items: CostLineItem[]
  vendor_ref: string
  vendor_name: string
  vendor_validity: string
  markup_pct: number
  selections: Record<string, 'sister' | 'vendor'>
  blend_rationale: string
  approved_by?: string
  approved_at?: string
}

// ─── Cost engine output ───────────────────────────────────────────────────────

export interface CostEngineOutput {
  opportunity_id: string
  version: number
  one_time_total: number
  recurring_total: number
  grand_total: number
  breakdown: { team: TeamKey; subtotal: number; items: CostLineItem[] }[]
  generated_at: string
}

// ─── Pricing ──────────────────────────────────────────────────────────────────

export interface PricingOutput {
  opportunity_id: string
  cost_engine_version: number
  margins: { lean: number; standard: number; premium: number }
  risk_loading: number
  pricing_rationale: string
  quotes: {
    tier: QuoteTier
    internal_cost: number
    margin_pct: number
    client_price: number
    gross_profit: number
    scope_summary: string
    timeline: string
    scope_items: string[]
  }[]
  benchmark_position: string
  competitiveness: 'Strong' | 'Moderate' | 'Weak'
  generated_at: string
}

// ─── Approval ────────────────────────────────────────────────────────────────

export interface ApprovalStage {
  stage: number
  label: string
  approvers: { role: UserRole; name: string; approved: boolean; approved_at?: string; comments?: string }[]
  status: 'done' | 'active' | 'waiting'
  parallel: boolean
}

// ─── Rate card ────────────────────────────────────────────────────────────────

export interface RateCardRole {
  role: string
  department: string
  daily_rate: number
  overhead_loading: number
  fully_loaded_rate: number
  grade: 'Junior' | 'Mid' | 'Senior'
  notes: string
}

export interface RateCard {
  version: string
  created_by: string
  created_at: string
  finance_approved: boolean
  finance_approved_at?: string
  cfo_approved: boolean
  cfo_approved_at?: string
  status: 'draft' | 'active' | 'archived'
  overhead_loading: number
  roles: RateCardRole[]
}

// ─── Estimation table ─────────────────────────────────────────────────────────

export interface EstimationRow {
  category: string
  deliverable_type: string
  complexity: 'Low' | 'Medium' | 'High' | '—'
  base_days: number
  low_days: number
  high_days: number
  applies_per: string
  notes: string
}

export interface EstimationTable {
  version: string
  ps_manager_approved: boolean
  ps_manager_approved_at?: string
  sa_approved: boolean
  sa_approved_at?: string
  status: 'draft' | 'active' | 'archived'
  rows: EstimationRow[]
}

// ─── AI agent response shapes ─────────────────────────────────────────────────

export interface AIAnalysisResponse {
  summary: DiscoverySummary
  scorecard: QualScorecard
  architecture_hints: Partial<ArchitectureDefinition>
  proposal_sections: { title: string; draft: string }[]
}

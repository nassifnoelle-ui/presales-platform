import type { QualCriterion } from '@/types'

// ─── Decision thresholds (from scoring Excel) ─────────────────────────────────
export const DECISION_THRESHOLDS = {
  PROCEED:          80,   // ≥ 80%  → Proceed
  CAUTION:          60,   // 60–79% → Proceed with Caution
  // < 60%                        → Reject
}

// ─── 24 criteria with weights (total = 100%) ──────────────────────────────────
export const SCORING_CRITERIA: Omit<QualCriterion, 'score' | 'weighted_score' | 'comment'>[] = [
  // Strategic Alignment — 20%
  { category: 'Strategic Alignment',   criterion: 'Strategic Fit',           weight: 5 },
  { category: 'Strategic Alignment',   criterion: 'Sector Alignment',        weight: 5 },
  { category: 'Strategic Alignment',   criterion: 'Capability Match',        weight: 5 },
  { category: 'Strategic Alignment',   criterion: 'Innovation / Reference Value', weight: 5 },
  // Client & Stakeholder — 15%
  { category: 'Client & Stakeholder',  criterion: 'Client Credibility',      weight: 4 },
  { category: 'Client & Stakeholder',  criterion: 'Decision Authority Access', weight: 4 },
  { category: 'Client & Stakeholder',  criterion: 'Relationship Strength',   weight: 4 },
  { category: 'Client & Stakeholder',  criterion: 'Stakeholder Alignment',   weight: 3 },
  // Business & Financial — 20%
  { category: 'Business & Financial',  criterion: 'Revenue Potential',       weight: 6 },
  { category: 'Business & Financial',  criterion: 'Profitability',           weight: 6 },
  { category: 'Business & Financial',  criterion: 'Budget Availability',     weight: 5 },
  { category: 'Business & Financial',  criterion: 'Payment Risk',            weight: 3 },
  // Technical Feasibility — 20%
  { category: 'Technical Feasibility', criterion: 'Solution Complexity Fit', weight: 6 },
  { category: 'Technical Feasibility', criterion: 'Technology Fit',          weight: 5 },
  { category: 'Technical Feasibility', criterion: 'Integration Requirements', weight: 5 },
  { category: 'Technical Feasibility', criterion: 'Security & Compliance',   weight: 4 },
  // Delivery Capability — 15%
  { category: 'Delivery Capability',   criterion: 'Resource Availability',   weight: 4 },
  { category: 'Delivery Capability',   criterion: 'Timeline Feasibility',    weight: 4 },
  { category: 'Delivery Capability',   criterion: 'SMD Readiness',           weight: 4 },
  { category: 'Delivery Capability',   criterion: 'Delivery Risk',           weight: 3 },
  // Risk & Governance — 10%
  { category: 'Risk & Governance',     criterion: 'Regulatory Compliance',   weight: 3 },
  { category: 'Risk & Governance',     criterion: 'Contractual Acceptability', weight: 2 },
  { category: 'Risk & Governance',     criterion: 'Competitive Positioning', weight: 2 },
  { category: 'Risk & Governance',     criterion: 'Reputational Risk',       weight: 3 },
]

export const CATEGORY_WEIGHTS: Record<string, number> = {
  'Strategic Alignment':   20,
  'Client & Stakeholder':  15,
  'Business & Financial':  20,
  'Technical Feasibility': 20,
  'Delivery Capability':   15,
  'Risk & Governance':     10,
}

export const SCORE_LABELS: Record<number, string> = {
  1: 'Very weak fit / major concern / high risk',
  2: 'Weak fit / material concern',
  3: 'Acceptable / manageable with conditions',
  4: 'Strong fit / low concern',
  5: 'Excellent fit / very strong confidence',
}

// ─── Margin governance rules ──────────────────────────────────────────────────
export const MARGIN_RULES = {
  ABSOLUTE_FLOOR:      0.20,
  LEAN:    { min: 0.20, recommended: 0.22, max: 0.28 },
  STANDARD:{ min: 0.25, recommended: 0.30, max: 0.40 },
  PREMIUM: { min: 0.30, recommended: 0.38, max: 0.60 },
}

export const RISK_LOADING: Record<string, number> = {
  Low:      0.00,
  Medium:   0.03,
  High:     0.05,
  Critical: 0.08,
}

// ─── Team definitions ─────────────────────────────────────────────────────────
export const TEAMS = {
  infrastructure: { label: 'Infrastructure',    color: '#185FA5', owner: 'Infrastructure Director' },
  procurement:    { label: 'Procurement',       color: '#993C1D', owner: 'Procurement Manager' },
  cybersecurity:  { label: 'Cybersecurity',     color: '#993556', owner: 'Cybersecurity Lead' },
  hr:             { label: 'HR',                color: '#854F0B', owner: 'HR Admin' },
  support:        { label: 'Support',           color: '#3B6D11', owner: 'Support Manager' },
  development:    { label: 'Development / SMD', color: '#0F6E56', owner: 'Software Director' },
} as const

// ─── Approval workflow ────────────────────────────────────────────────────────
export const APPROVAL_STAGES = [
  { stage: 1, label: 'Pre-sales review',       parallel: false, roles: ['presales_manager'] },
  { stage: 2, label: 'Technical review',       parallel: true,  roles: ['solution_architect'] },
  { stage: 3, label: 'Business review',        parallel: true,  roles: ['sales_manager', 'gm'] },
  { stage: 4, label: 'Finance final approval', parallel: false, roles: ['cfo'] },
]

import { MARGIN_RULES, RISK_LOADING } from './constants'
import type { CostEngineOutput, PricingOutput, QuoteTier } from '@/types'

// ─── Governance enforcement ───────────────────────────────────────────────────
export function validateMargin(tier: QuoteTier, proposedMargin: number): {
  valid: boolean
  floor: number
  ceiling: number
  message?: string
} {
  const rules = {
    lean:     MARGIN_RULES.LEAN,
    standard: MARGIN_RULES.STANDARD,
    premium:  MARGIN_RULES.PREMIUM,
  }[tier]

  if (proposedMargin < MARGIN_RULES.ABSOLUTE_FLOOR) {
    return { valid: false, floor: rules.min, ceiling: rules.max,
      message: `Below absolute floor (${MARGIN_RULES.ABSOLUTE_FLOOR * 100}%). CFO countersignature required.` }
  }
  if (proposedMargin < rules.min) {
    return { valid: false, floor: rules.min, ceiling: rules.max,
      message: `Below ${tier} floor (${rules.min * 100}%). Requires override authority approval.` }
  }
  if (proposedMargin > rules.max) {
    return { valid: false, floor: rules.min, ceiling: rules.max,
      message: `Above ${tier} ceiling (${rules.max * 100}%).` }
  }
  return { valid: true, floor: rules.min, ceiling: rules.max }
}

// ─── Risk loading calculation ──────────────────────────────────────────────────
export function getRiskLevel(qualScore: number): { level: string; loading: number } {
  if (qualScore >= 80) return { level: 'Low',      loading: RISK_LOADING.Low }
  if (qualScore >= 60) return { level: 'Medium',   loading: RISK_LOADING.Medium }
  if (qualScore >= 50) return { level: 'High',     loading: RISK_LOADING.High }
  return                      { level: 'Critical', loading: RISK_LOADING.Critical }
}

// ─── Benchmark position ────────────────────────────────────────────────────────
const MARKET_MID_MULTIPLIER = 1.25  // our standard ~ lower-third of market

export function getBenchmarkPosition(standardPrice: number, costBase: number): {
  position: string
  competitiveness: 'Strong' | 'Moderate' | 'Weak'
  market_low: number
  market_high: number
} {
  const marketMid  = costBase * MARKET_MID_MULTIPLIER * 1.3
  const marketLow  = marketMid * 0.7
  const marketHigh = marketMid * 1.5

  if (standardPrice < marketMid) {
    return { position: 'Below market mid — competitive',
             competitiveness: 'Strong', market_low: marketLow, market_high: marketHigh }
  }
  if (standardPrice < marketHigh * 0.85) {
    return { position: 'At market mid',
             competitiveness: 'Moderate', market_low: marketLow, market_high: marketHigh }
  }
  return { position: 'Above market mid — premium positioning',
           competitiveness: 'Weak', market_low: marketLow, market_high: marketHigh }
}

// ─── Main pricing engine ───────────────────────────────────────────────────────
export function runPricingEngine(
  cost: CostEngineOutput,
  margins: { lean: number; standard: number; premium: number },
  qualScore: number,
  pricingRationale: string
): PricingOutput {

  const { level: riskLevel, loading: riskLoading } = getRiskLevel(qualScore)
  const costBase = cost.grand_total

  // Apply risk loading on top of cost base before margin
  const adjustedCost = costBase * (1 + riskLoading)

  const buildQuote = (tier: QuoteTier, margin: number, scopeItems: string[], timeline: string) => {
    const validation = validateMargin(tier, margin)
    const effectiveMargin = validation.valid ? margin : validation.floor
    const clientPrice = Math.round(adjustedCost * (1 + effectiveMargin))
    const grossProfit = clientPrice - Math.round(adjustedCost)

    return {
      tier,
      internal_cost: Math.round(adjustedCost),
      margin_pct: effectiveMargin,
      client_price: clientPrice,
      gross_profit: grossProfit,
      scope_summary: scopeItems.slice(0, 3).join(' · '),
      timeline,
      scope_items: scopeItems,
    }
  }

  const benchmark = getBenchmarkPosition(
    Math.round(adjustedCost * (1 + margins.standard)),
    costBase
  )

  return {
    opportunity_id:       cost.opportunity_id,
    cost_engine_version:  cost.version,
    margins,
    risk_loading:         riskLoading,
    pricing_rationale:    pricingRationale,
    quotes: [
      buildQuote('lean', margins.lean, [
        'Core Umbraco + APEX design alignment',
        'UAEPASS integration + SSO',
        'Reverse proxy + WAF',
        'WCAG 2.1 AA baseline',
        'Basic chatbot (FAQ only)',
        '4-week hypercare',
      ], '22 weeks'),
      buildQuote('standard', margins.standard, [
        'Full Lean scope plus:',
        'Unified search across both platforms',
        'AI chatbot — full NLU, bilingual',
        'WCAG 2.1 AAA + 3 PoD innovations',
        'GSRS Q138–Q161 compliance',
        'Enterprise monitoring dashboard',
        'L2 + L3 support — 12 months',
        'Knowledge transfer sessions',
      ], '27 weeks'),
      buildQuote('premium', margins.premium, [
        'Full Standard scope plus:',
        'AI sign language avatar (Arabic SL)',
        '6 UN language support + auto-translate',
        'Content personalisation engine',
        'Advanced analytics & heatmaps',
        '24-month L2/L3 support',
        'Dedicated account engineer',
        'Quarterly review sessions',
      ], '32 weeks'),
    ],
    benchmark_position:   benchmark.position,
    competitiveness:      benchmark.competitiveness,
    generated_at:         new Date().toISOString(),
  }
}

// ─── Cost engine aggregation ───────────────────────────────────────────────────
export function runCostEngine(
  opportunityId: string,
  teamInputs: Record<string, { items: { amount: number; type: string }[]; total: number }>,
  version: number
): CostEngineOutput {
  let oneTimeTotal = 0
  let recurringTotal = 0

  const breakdown = Object.entries(teamInputs).map(([team, input]) => {
    const subtotal = input.total
    input.items.forEach(item => {
      if (item.type === 'one_time') oneTimeTotal += item.amount
      else recurringTotal += item.amount
    })
    return { team: team as any, subtotal, items: input.items as any }
  })

  return {
    opportunity_id: opportunityId,
    version,
    one_time_total:  oneTimeTotal,
    recurring_total: recurringTotal,
    grand_total:     oneTimeTotal + recurringTotal,
    breakdown,
    generated_at:    new Date().toISOString(),
  }
}

// ─── Format helpers ────────────────────────────────────────────────────────────
export const formatAED = (n: number) =>
  'AED ' + Math.round(n).toLocaleString('en-AE')

export const formatPct = (n: number) =>
  (n * 100).toFixed(0) + '%'

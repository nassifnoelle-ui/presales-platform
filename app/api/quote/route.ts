import { NextRequest, NextResponse } from 'next/server'
import { runPricingEngine, runCostEngine, validateMargin } from '@/lib/pricing-engine'

export async function POST(req: NextRequest) {
  try {
    const { team_inputs, margins, qual_score, pricing_rationale, opportunity_id } = await req.json()

    // Governance enforcement — validate margins before running engine
    const tiers = ['lean', 'standard', 'premium'] as const
    for (const tier of tiers) {
      const validation = validateMargin(tier, margins[tier])
      if (!validation.valid) {
        return NextResponse.json({
          error: `Margin violation on ${tier}: ${validation.message}`,
          floor: validation.floor,
          ceiling: validation.ceiling,
          governance_block: true,
        }, { status: 422 })
      }
    }

    // Run cost engine aggregation
    const costOutput = runCostEngine(opportunity_id, team_inputs, 1)

    // Run pricing engine
    const pricingOutput = runPricingEngine(
      costOutput,
      margins,
      qual_score || 70,
      pricing_rationale || 'Standard government project'
    )

    return NextResponse.json({ success: true, cost: costOutput, pricing: pricingOutput })
  } catch (err: any) {
    console.error('[quote]', err)
    return NextResponse.json({ error: err.message || 'Pricing failed' }, { status: 500 })
  }
}

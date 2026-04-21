import { NextRequest, NextResponse } from 'next/server'
import { searchDeals, getDeal, STAGE_TO_PHASE, type HSFilter } from '@/lib/hubspot/client'

// ─── GET /api/hubspot/deals ───────────────────────────────────────────────────
// Returns all deals in the Pre-Sales / Bids pipeline, mapped to platform format

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const stage = searchParams.get('stage')    // Filter by stage label
    const limit = parseInt(searchParams.get('limit') || '50')

    const filters: HSFilter[] = [
      // Only deals in the Pre-Sales pipeline (set HUBSPOT_PIPELINE_ID in env)
      ...(process.env.HUBSPOT_PIPELINE_ID ? [{
        propertyName: 'pipeline' as const,
        operator: 'EQ' as const,
        value: process.env.HUBSPOT_PIPELINE_ID,
      }] : []),
      // Filter by stage if provided
      ...(stage ? [{
        propertyName: 'dealstage' as const,
        operator: 'EQ' as const,
        value: stage,
      }] : []),
    ]

    const { results } = await searchDeals(filters)

    const deals = results.slice(0, limit).map(deal => {
      const p = deal.properties
      return {
        deal_id:             deal.id,
        opportunity_id:      p.ps_platform_opportunity_id || deal.id,
        name:                p.dealname || '',
        stage_label:         p.dealstage || '',
        phase:               STAGE_TO_PHASE[p.dealstage || ''] || 'unknown',
        rfp_ref:             p.ps_rfp_reference || '',
        estimated_value:     parseFloat(p.amount || '0'),
        deadline:            p.ps_submission_deadline || '',
        qualification_score: p.ps_qualification_score ? parseFloat(p.ps_qualification_score) : null,
        bid_decision:        p.ps_bid_decision || null,
        quote_standard:      p.ps_quote_standard ? parseFloat(p.ps_quote_standard) : null,
        approval_stage:      p.ps_approval_stage ? parseInt(p.ps_approval_stage) : null,
        last_sync:           p.ps_last_sync || null,
        has_rfp_text:        (p.ps_rfp_text || '').length > 50,
        updated_at:          deal.updatedAt,
      }
    })

    // Group by phase for pipeline view
    const byPhase = deals.reduce((acc, deal) => {
      const phase = deal.phase
      if (!acc[phase]) acc[phase] = []
      acc[phase].push(deal)
      return acc
    }, {} as Record<string, typeof deals>)

    return NextResponse.json({ deals, by_phase: byPhase, total: results.length })
  } catch (err: any) {
    console.error('[hubspot/deals]', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

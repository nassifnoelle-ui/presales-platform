import { NextRequest, NextResponse } from 'next/server'
import {
  syncQualificationToHubSpot,
  syncArchitectureToHubSpot,
  syncPricingToHubSpot,
  syncApprovalStageToHubSpot,
  findDealByOpportunityId,
} from '@/lib/hubspot/sync'
import type { QualScorecard, PricingOutput } from '@/types'

// ─── POST /api/hubspot/sync ───────────────────────────────────────────────────
// Called by the platform UI after each milestone to push state to HubSpot
//
// Body: { event, opportunity_id, deal_id?, payload }
// Events: 'qualification' | 'architecture' | 'pricing' | 'approval' | 'matrix'

export async function POST(req: NextRequest) {
  try {
    const { event, opportunity_id, deal_id: rawDealId, payload } = await req.json()

    if (!event || !opportunity_id) {
      return NextResponse.json({ error: 'event and opportunity_id required' }, { status: 400 })
    }

    // Resolve deal ID — use provided or look up from opportunity ID
    let dealId = rawDealId
    if (!dealId) {
      const deal = await findDealByOpportunityId(opportunity_id)
      if (!deal) {
        return NextResponse.json({ error: `No HubSpot deal found for opportunity ${opportunity_id}` }, { status: 404 })
      }
      dealId = deal.id
    }

    switch (event) {
      case 'qualification': {
        const scorecard = payload as QualScorecard
        await syncQualificationToHubSpot(dealId, scorecard, opportunity_id)
        return NextResponse.json({
          success: true,
          message: `Qualification synced — score: ${scorecard.total_weighted_score}% · decision: ${scorecard.decision}`,
        })
      }

      case 'architecture': {
        await syncArchitectureToHubSpot(dealId, payload.cyber_route)
        return NextResponse.json({
          success: true,
          message: `Architecture synced — cyber route: ${payload.cyber_route}`,
        })
      }

      case 'pricing': {
        const pricing = payload as PricingOutput
        await syncPricingToHubSpot(dealId, pricing)
        const std = pricing.quotes.find(q => q.tier === 'standard')
        return NextResponse.json({
          success: true,
          message: `Pricing synced — standard quote: AED ${std?.client_price.toLocaleString()}`,
        })
      }

      case 'approval': {
        await syncApprovalStageToHubSpot(dealId, payload.stage, payload.approved)
        return NextResponse.json({
          success: true,
          message: `Approval stage ${payload.stage} synced`,
        })
      }

      default:
        return NextResponse.json({ error: `Unknown event: ${event}` }, { status: 400 })
    }

  } catch (err: any) {
    console.error('[hubspot/sync]', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

// ─── GET /api/hubspot/sync?opportunity_id=xxx ─────────────────────────────────
// Fetch current HubSpot deal state for an opportunity

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const opportunityId = searchParams.get('opportunity_id')
    if (!opportunityId) return NextResponse.json({ error: 'opportunity_id required' }, { status: 400 })

    const deal = await findDealByOpportunityId(opportunityId)
    if (!deal) return NextResponse.json({ error: 'Deal not found' }, { status: 404 })

    return NextResponse.json({
      deal_id:            deal.id,
      deal_name:          deal.properties.dealname,
      stage:              deal.properties.dealstage,
      qualification_score: deal.properties.ps_qualification_score,
      bid_decision:       deal.properties.ps_bid_decision,
      quote_standard:     deal.properties.ps_quote_standard,
      last_sync:          deal.properties.ps_last_sync,
    })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

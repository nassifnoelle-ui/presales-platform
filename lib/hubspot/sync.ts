import {
  getDeal, updateDeal, createDeal, searchDeals,
  attachFileToDeal, STAGE_TO_PHASE, PHASE_TO_STAGE,
  type HSDeal,
} from './client'
import type { Opportunity, QualScorecard, PricingOutput } from '@/types'

// ─── HubSpot deal → Platform opportunity ─────────────────────────────────────
// Called when HubSpot webhook fires or when platform polls for updates

export function hsDealToOpportunity(deal: HSDeal): Partial<Opportunity> {
  const p = deal.properties
  return {
    id:              p.ps_platform_opportunity_id || deal.id,
    ref:             p.ps_rfp_reference           || '',
    name:            p.dealname                   || '',
    client:          p.dealname?.split(' – ')[0]  || '',
    sector:          p.ps_client_sector           || '',
    estimated_value: parseFloat(p.amount || '0'),
    deadline:        p.ps_submission_deadline     || p.closedate || '',
    status:          (STAGE_TO_PHASE[p.dealstage || ''] as any) || 'discovery',
    rfp_text:        p.ps_rfp_text                || '',
  }
}

// ─── Platform state → HubSpot deal properties ────────────────────────────────
// Called after each platform milestone to push state back to HubSpot

export async function syncQualificationToHubSpot(
  dealId: string,
  scorecard: QualScorecard,
  opportunityId: string
): Promise<void> {
  await updateDeal(dealId, {
    ps_qualification_score:    scorecard.total_weighted_score,
    ps_bid_decision:           scorecard.decision,
    ps_platform_opportunity_id: opportunityId,
    ps_last_sync:              new Date().toISOString(),
    dealstage:                 getDealStageId('Qualification'),
  })
}

export async function syncArchitectureToHubSpot(
  dealId: string,
  cyberRoute: string
): Promise<void> {
  await updateDeal(dealId, {
    ps_cyber_route:  cyberRoute,
    ps_last_sync:    new Date().toISOString(),
    dealstage:       getDealStageId('Architecture'),
  })
}

export async function syncPricingToHubSpot(
  dealId: string,
  pricing: PricingOutput
): Promise<void> {
  const lean     = pricing.quotes.find(q => q.tier === 'lean')
  const standard = pricing.quotes.find(q => q.tier === 'standard')
  const premium  = pricing.quotes.find(q => q.tier === 'premium')

  await updateDeal(dealId, {
    ps_quote_lean:     lean?.client_price     || 0,
    ps_quote_standard: standard?.client_price || 0,
    ps_quote_premium:  premium?.client_price  || 0,
    amount:            standard?.client_price || 0,  // Update deal value to standard quote
    ps_last_sync:      new Date().toISOString(),
    dealstage:         getDealStageId('Pricing'),
  })
}

export async function syncApprovalStageToHubSpot(
  dealId: string,
  approvalStage: number,
  approved: boolean
): Promise<void> {
  const props: Record<string, string | number> = {
    ps_approval_stage: approvalStage,
    ps_last_sync:      new Date().toISOString(),
  }
  if (approved && approvalStage === 4) {
    props.dealstage = getDealStageId('Proposal Sent')
  } else {
    props.dealstage = getDealStageId('Approval')
  }
  await updateDeal(dealId, props)
}

export async function syncComplianceMatrixToHubSpot(
  dealId: string,
  matrixBuffer: Buffer,
  opportunityName: string
): Promise<string> {
  const fileName = `${opportunityName.replace(/\s+/g, '_')}_Compliance_Matrix.xlsx`
  return attachFileToDeal(dealId, fileName, matrixBuffer, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
}

// ─── Create platform opportunity from HubSpot deal ────────────────────────────
// Called when webhook fires for a new "RFP Received" deal

export async function createOpportunityFromDeal(dealId: string): Promise<Partial<Opportunity>> {
  const deal = await getDeal(dealId)
  const opportunity = hsDealToOpportunity(deal)

  // Mark HubSpot deal as linked to platform
  await updateDeal(dealId, {
    ps_platform_opportunity_id: dealId,  // Use HubSpot ID as platform ID initially
    ps_last_sync: new Date().toISOString(),
  })

  return opportunity
}

// ─── Find HubSpot deal by platform opportunity ID ─────────────────────────────

export async function findDealByOpportunityId(opportunityId: string): Promise<HSDeal | null> {
  const results = await searchDeals([
    { propertyName: 'ps_platform_opportunity_id', operator: 'EQ', value: opportunityId },
  ])
  return results.results[0] || null
}

// ─── Find deals in "RFP Received" stage (for polling) ────────────────────────

export async function getNewRFPDeals(): Promise<HSDeal[]> {
  const results = await searchDeals([
    { propertyName: 'dealstage', operator: 'EQ', value: getDealStageId('RFP Received') },
    { propertyName: 'ps_platform_opportunity_id', operator: 'NOT_HAS_PROPERTY' },
  ])
  return results.results
}

// ─── Pipeline stage ID lookup ─────────────────────────────────────────────────
// In production: fetch from HubSpot and cache. For now, use label as fallback.

let _stageCache: Record<string, string> = {}

export function setStageCache(cache: Record<string, string>) {
  _stageCache = cache
}

function getDealStageId(label: string): string {
  return _stageCache[label] || label  // Falls back to label if cache not populated
}

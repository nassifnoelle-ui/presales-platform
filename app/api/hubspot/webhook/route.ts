import { NextRequest, NextResponse } from 'next/server'
import { verifyWebhookSignature, getDeal, updateDeal, STAGE_TO_PHASE } from '@/lib/hubspot/client'
import { createOpportunityFromDeal } from '@/lib/hubspot/sync'
import { analyseRFP } from '@/lib/ai-agent'
import { generateComplianceMatrix } from '@/lib/matrix-export'

// ─── HubSpot webhook payload shape ───────────────────────────────────────────
interface HSWebhookEvent {
  eventId:        number
  subscriptionId: number
  portalId:       number
  occurredAt:     number
  subscriptionType: string
  attemptNumber:  number
  objectId:       number        // Deal ID
  propertyName?:  string
  propertyValue?: string
  changeSource?:  string
}

// ─── POST /api/hubspot/webhook ────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  const rawBody = await req.text()

  // ── Signature verification (production security) ──────────────────────────
  const signature = req.headers.get('x-hubspot-signature') || ''
  const clientSecret = process.env.HUBSPOT_CLIENT_SECRET || ''

  if (clientSecret && !verifyWebhookSignature(rawBody, signature, clientSecret)) {
    console.warn('[webhook] Invalid signature — rejected')
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }

  let events: HSWebhookEvent[]
  try {
    events = JSON.parse(rawBody)
    if (!Array.isArray(events)) events = [events]
  } catch {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 })
  }

  // Process each event (HubSpot batches events)
  const results = await Promise.allSettled(events.map(handleEvent))

  const errors = results.filter(r => r.status === 'rejected').map(r => (r as any).reason?.message)
  if (errors.length > 0) console.error('[webhook] Event errors:', errors)

  // Always return 200 — HubSpot retries on non-2xx
  return NextResponse.json({
    received: events.length,
    processed: results.filter(r => r.status === 'fulfilled').length,
    errors: errors.length,
  })
}

// ─── Event handler ────────────────────────────────────────────────────────────
async function handleEvent(event: HSWebhookEvent): Promise<void> {
  const dealId = event.objectId.toString()

  // Only handle deal stage changes
  if (event.subscriptionType !== 'deal.propertyChange') return
  if (event.propertyName !== 'dealstage') return

  const newStage = event.propertyValue || ''
  const phase = STAGE_TO_PHASE[newStage]

  console.log(`[webhook] Deal ${dealId} moved to stage: "${newStage}" → phase: "${phase || 'unknown'}"`)

  if (!phase) return  // Not a stage we care about

  switch (phase) {
    case 'discovery':
      await handleRFPReceived(dealId)
      break
    // Other phases are triggered from the platform UI, not from HubSpot
    // But we log them for audit purposes
    default:
      console.log(`[webhook] Stage ${phase} tracked — no automated action`)
  }
}

// ─── RFP Received handler ─────────────────────────────────────────────────────
// Triggered when deal moves to "RFP Received" stage in HubSpot
// Creates platform opportunity + runs AI analysis if RFP text is attached

async function handleRFPReceived(dealId: string): Promise<void> {
  // 1. Fetch full deal from HubSpot
  const deal = await getDeal(dealId)
  const p = deal.properties

  // 2. Create opportunity in platform
  const opportunity = await createOpportunityFromDeal(dealId)
  console.log(`[webhook] Created opportunity from deal ${dealId}:`, opportunity.name)

  // 3. If RFP text is attached, run AI analysis immediately
  const rfpText = p.ps_rfp_text || ''
  if (rfpText.length >= 50) {
    console.log(`[webhook] RFP text found (${rfpText.length} chars) — running AI analysis`)

    try {
      const analysis = await analyseRFP(rfpText, {
        client:          p.dealname || 'Unknown',
        ref:             p.ps_rfp_reference || dealId,
        sector:          p.ps_client_sector || 'Unknown',
        estimated_value: p.amount || 'TBD',
        deadline:        p.ps_submission_deadline || 'TBD',
      })

      // 4. Generate compliance matrix
      const matrixBuffer = generateComplianceMatrix(
        analysis,
        p.dealname || 'Opportunity',
        p.dealname?.split(' – ')[0] || 'Client'
      )

      // 5. Push results back to HubSpot
      await updateDeal(dealId, {
        ps_qualification_score: analysis.scorecard.total_weighted_score,
        ps_bid_decision:        analysis.scorecard.decision,
        ps_last_sync:           new Date().toISOString(),
      })

      // Note: File attachment requires Buffer — matrix-export returns ArrayBuffer
      // Convert: Buffer.from(matrixBuffer as ArrayBuffer)
      console.log(`[webhook] Analysis complete — score: ${analysis.scorecard.total_weighted_score}% · decision: ${analysis.scorecard.decision}`)

    } catch (err: any) {
      console.error(`[webhook] AI analysis failed for deal ${dealId}:`, err.message)
      // Don't throw — webhook should still return 200
    }
  } else {
    console.log(`[webhook] No RFP text on deal ${dealId} — platform ready for manual entry`)
  }
}

// ─── GET /api/hubspot/webhook — health check ──────────────────────────────────
export async function GET() {
  return NextResponse.json({ status: 'Webhook receiver active', timestamp: new Date().toISOString() })
}

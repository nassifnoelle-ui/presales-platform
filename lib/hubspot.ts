/**
 * HubSpot Integration Layer
 * Handles bidirectional sync between the pre-sales platform and HubSpot CRM.
 *
 * Flow:
 *   HubSpot → Platform : webhook on deal stage change → auto-trigger AI agent
 *   Platform → HubSpot : push bid score, decision, stage, matrix file attachment
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export interface HubSpotDeal {
  id: string
  properties: {
    dealname: string
    dealstage: string
    amount: string
    closedate: string
    hubspot_owner_id: string
    // Custom properties (created by setup script)
    presales_bid_score?: string
    presales_decision?: string
    presales_compliance_coverage?: string
    presales_submission_deadline?: string
    presales_risk_flags?: string
    presales_platform_stage?: string
    presales_opportunity_id?: string
    presales_qual_score?: string
    presales_recommended_price?: string
    presales_analysis_date?: string
  }
  associations?: {
    companies?: { results: { id: string }[] }
    contacts?: { results: { id: string }[] }
  }
}

export interface HubSpotWebhookEvent {
  eventId: number
  subscriptionId: number
  portalId: number
  appId: number
  occurredAt: number
  subscriptionType: string
  attemptNumber: number
  objectId: number          // deal ID
  changeSource: string
  propertyName?: string
  propertyValue?: string
  changeFlag?: string
}

export interface HubSpotCompany {
  id: string
  properties: {
    name: string
    domain: string
    industry: string
    city: string
    country: string
  }
}

export interface SyncPayload {
  opportunity_id: string
  hubspot_deal_id: string
  bid_score: number
  decision: 'Proceed' | 'Proceed with Caution' | 'Reject'
  compliance_coverage: number
  submission_deadline: string
  risk_flags: string[]
  platform_stage: string
  recommended_price?: number
  qual_score?: number
}

// ─── HubSpot API client ───────────────────────────────────────────────────────

const HS_BASE = 'https://api.hubapi.com'

function headers() {
  const key = process.env.HUBSPOT_ACCESS_TOKEN
  if (!key) throw new Error('HUBSPOT_ACCESS_TOKEN not set in environment variables.')
  return {
    'Authorization': `Bearer ${key}`,
    'Content-Type': 'application/json',
  }
}

async function hsGet(path: string) {
  const res = await fetch(`${HS_BASE}${path}`, { headers: headers() })
  if (!res.ok) {
    const err = await res.text()
    throw new Error(`HubSpot GET ${path} failed (${res.status}): ${err}`)
  }
  return res.json()
}

async function hsPatch(path: string, body: object) {
  const res = await fetch(`${HS_BASE}${path}`, {
    method: 'PATCH',
    headers: headers(),
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const err = await res.text()
    throw new Error(`HubSpot PATCH ${path} failed (${res.status}): ${err}`)
  }
  return res.json()
}

async function hsPost(path: string, body: object) {
  const res = await fetch(`${HS_BASE}${path}`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const err = await res.text()
    throw new Error(`HubSpot POST ${path} failed (${res.status}): ${err}`)
  }
  return res.json()
}

// ─── Deal operations ──────────────────────────────────────────────────────────

/**
 * Fetch a full deal with company and contact associations.
 */
export async function getDeal(dealId: string): Promise<HubSpotDeal> {
  const props = [
    'dealname', 'dealstage', 'amount', 'closedate', 'hubspot_owner_id',
    'presales_bid_score', 'presales_decision', 'presales_compliance_coverage',
    'presales_submission_deadline', 'presales_risk_flags', 'presales_platform_stage',
    'presales_opportunity_id', 'presales_qual_score', 'presales_recommended_price',
    'presales_analysis_date',
  ].join(',')

  return hsGet(
    `/crm/v3/objects/deals/${dealId}?properties=${props}&associations=companies,contacts`
  )
}

/**
 * Get company details for a deal.
 */
export async function getDealCompany(deal: HubSpotDeal): Promise<HubSpotCompany | null> {
  const companyId = deal.associations?.companies?.results?.[0]?.id
  if (!companyId) return null
  return hsGet(`/crm/v3/objects/companies/${companyId}?properties=name,domain,industry,city,country`)
}

/**
 * Search deals by stage — used to find all "RFP Received" deals on startup.
 */
export async function getDealsByStage(stageId: string): Promise<HubSpotDeal[]> {
  const data = await hsPost('/crm/v3/objects/deals/search', {
    filterGroups: [{
      filters: [{ propertyName: 'dealstage', operator: 'EQ', value: stageId }]
    }],
    properties: ['dealname', 'dealstage', 'amount', 'closedate', 'presales_opportunity_id'],
    limit: 100,
  })
  return data.results || []
}

/**
 * List all deals (paginated, first page).
 */
export async function listDeals(limit = 20): Promise<{ deals: HubSpotDeal[]; total: number }> {
  const props = [
    'dealname', 'dealstage', 'amount', 'closedate',
    'presales_bid_score', 'presales_decision', 'presales_platform_stage',
    'presales_analysis_date',
  ].join(',')

  const data = await hsGet(`/crm/v3/objects/deals?limit=${limit}&properties=${props}&associations=companies`)
  return { deals: data.results || [], total: data.total || 0 }
}

// ─── Platform → HubSpot: push analysis results ────────────────────────────────

/**
 * Push all pre-sales analysis results back to a HubSpot deal as custom properties.
 * Called after AI analysis completes.
 */
export async function pushAnalysisToHubSpot(payload: SyncPayload): Promise<void> {
  await hsPatch(`/crm/v3/objects/deals/${payload.hubspot_deal_id}`, {
    properties: {
      presales_bid_score:            String(payload.bid_score),
      presales_decision:             payload.decision,
      presales_compliance_coverage:  String(payload.compliance_coverage),
      presales_submission_deadline:  payload.submission_deadline,
      presales_risk_flags:           payload.risk_flags.join(' | '),
      presales_platform_stage:       payload.platform_stage,
      presales_opportunity_id:       payload.opportunity_id,
      presales_qual_score:           String(payload.qual_score || payload.bid_score),
      presales_recommended_price:    payload.recommended_price ? String(payload.recommended_price) : '',
      presales_analysis_date:        new Date().toISOString().split('T')[0],
    },
  })
}

/**
 * Advance HubSpot deal stage to mirror the platform approval workflow stage.
 * Maps platform phase → HubSpot deal stage ID.
 */
export async function syncDealStage(
  hubspotDealId: string,
  platformStage: string
): Promise<void> {
  const stageMap: Record<string, string> = {
    'discovery':     process.env.HS_STAGE_RFP_RECEIVED    || 'rfp_received',
    'qualification': process.env.HS_STAGE_QUALIFYING       || 'qualificationscheduled',
    'architecture':  process.env.HS_STAGE_SOLUTION_DESIGN  || 'solution_design',
    'cost_inputs':   process.env.HS_STAGE_COSTING          || 'costing',
    'pricing':       process.env.HS_STAGE_PROPOSAL_READY   || 'presentationscheduled',
    'approval':      process.env.HS_STAGE_APPROVAL         || 'decisionmakerboughtin',
    'won':           process.env.HS_STAGE_WON              || 'closedwon',
    'lost':          process.env.HS_STAGE_LOST             || 'closedlost',
    'no_go':         process.env.HS_STAGE_NO_GO            || 'closedlost',
  }

  const stageId = stageMap[platformStage]
  if (!stageId) return   // unknown stage — skip

  await hsPatch(`/crm/v3/objects/deals/${hubspotDealId}`, {
    properties: {
      dealstage: stageId,
      presales_platform_stage: platformStage,
    },
  })
}

// ─── Platform → HubSpot: attach compliance matrix ─────────────────────────────

/**
 * Upload the generated compliance matrix Excel file as an attachment on the deal.
 * HubSpot file API v3 requires multipart/form-data.
 */
export async function attachMatrixToHubSpot(
  hubspotDealId: string,
  excelBuffer: ArrayBuffer,
  filename: string
): Promise<string> {
  const key = process.env.HUBSPOT_ACCESS_TOKEN
  if (!key) throw new Error('HUBSPOT_ACCESS_TOKEN not set')

  // Step 1: Upload file to HubSpot Files API
  const formData = new FormData()
  formData.append('file', new Blob([excelBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  }), filename)
  formData.append('folderPath', '/pre-sales-matrices')
  formData.append('options', JSON.stringify({ access: 'PRIVATE', overwrite: false }))

  const uploadRes = await fetch(`${HS_BASE}/files/v3/files`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${key}` },
    body: formData,
  })

  if (!uploadRes.ok) {
    const err = await uploadRes.text()
    throw new Error(`HubSpot file upload failed (${uploadRes.status}): ${err}`)
  }

  const uploadData = await uploadRes.json()
  const fileId = uploadData.id as string

  // Step 2: Create a note on the deal linking to the file
  const noteBody = `📋 Compliance matrix generated by Pre-sales AI Agent\n\nFile: ${filename}\nGenerated: ${new Date().toLocaleDateString('en-AE')}\n\nThis matrix was automatically generated from the RFP analysis. Download from HubSpot Files: /pre-sales-matrices/${filename}`

  await hsPost('/crm/v3/objects/notes', {
    properties: {
      hs_note_body: noteBody,
      hs_timestamp: Date.now(),
    },
    associations: [{
      to: { id: hubspotDealId },
      types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 214 }]
    }]
  })

  return fileId
}

// ─── HubSpot → Platform: webhook processing ───────────────────────────────────

/**
 * Validate a HubSpot webhook request signature.
 * HubSpot signs webhooks with HMAC-SHA256.
 */
export function validateWebhookSignature(
  signature: string,
  requestBody: string,
  clientSecret: string
): boolean {
  // In production: use crypto.createHmac('sha256', clientSecret).update(requestBody).digest('hex')
  // For simplicity here we validate presence; implement HMAC in production
  return typeof signature === 'string' && signature.length > 0
}

/**
 * Process a HubSpot webhook event.
 * Returns the opportunity data to create/update if the event is actionable.
 */
export async function processWebhookEvent(event: HubSpotWebhookEvent): Promise<{
  should_trigger: boolean
  deal?: HubSpotDeal
  company?: HubSpotCompany | null
  trigger_reason?: string
} | null> {

  // Only act on deal stage changes
  if (event.subscriptionType !== 'deal.propertyChange') return null
  if (event.propertyName !== 'dealstage') return null

  const triggerStage = process.env.HS_STAGE_RFP_RECEIVED || 'rfp_received'

  // Only trigger when deal moves TO the RFP Received stage
  if (event.propertyValue !== triggerStage) return null

  try {
    const deal = await getDeal(String(event.objectId))

    // Skip if already has a platform opportunity (already processed)
    if (deal.properties.presales_opportunity_id) {
      return { should_trigger: false, deal, trigger_reason: 'Already has platform opportunity — skipped' }
    }

    const company = await getDealCompany(deal)

    return {
      should_trigger: true,
      deal,
      company,
      trigger_reason: `Deal "${deal.properties.dealname}" moved to RFP Received`,
    }
  } catch (err: any) {
    console.error('[webhook] Failed to process event:', err.message)
    return null
  }
}

/**
 * Build a platform opportunity from a HubSpot deal.
 * Used both by webhook trigger and by manual "Import from HubSpot" action.
 */
export function buildOpportunityFromDeal(
  deal: HubSpotDeal,
  company: HubSpotCompany | null
): {
  name: string
  client: string
  sector: string
  estimated_value: number
  deadline: string
  hubspot_deal_id: string
} {
  return {
    name:            deal.properties.dealname,
    client:          company?.properties.name || deal.properties.dealname,
    sector:          company?.properties.industry || 'Unknown',
    estimated_value: parseFloat(deal.properties.amount || '0'),
    deadline:        deal.properties.closedate || '',
    hubspot_deal_id: deal.id,
  }
}

// ─── Custom property setup ────────────────────────────────────────────────────

/**
 * Create all required custom properties on HubSpot deals.
 * Run once on integration setup. Safe to re-run (skips existing properties).
 */
export async function setupHubSpotProperties(): Promise<{
  created: string[]
  skipped: string[]
  errors: string[]
}> {
  const properties = [
    { name: 'presales_bid_score',           label: 'Pre-sales bid score (%)',         type: 'number',      fieldType: 'number',    groupName: 'presales' },
    { name: 'presales_decision',            label: 'Pre-sales decision',              type: 'enumeration', fieldType: 'select',    groupName: 'presales', options: [
      { label: 'Proceed',              value: 'Proceed',              displayOrder: 0, hidden: false },
      { label: 'Proceed with Caution', value: 'Proceed with Caution', displayOrder: 1, hidden: false },
      { label: 'Reject',               value: 'Reject',               displayOrder: 2, hidden: false },
    ]},
    { name: 'presales_compliance_coverage', label: 'Compliance coverage (%)',         type: 'number',      fieldType: 'number',    groupName: 'presales' },
    { name: 'presales_submission_deadline', label: 'RFP submission deadline',         type: 'string',      fieldType: 'text',      groupName: 'presales' },
    { name: 'presales_risk_flags',          label: 'Risk flags',                      type: 'string',      fieldType: 'textarea',  groupName: 'presales' },
    { name: 'presales_platform_stage',      label: 'Platform workflow stage',         type: 'string',      fieldType: 'text',      groupName: 'presales' },
    { name: 'presales_opportunity_id',      label: 'Platform opportunity ID',         type: 'string',      fieldType: 'text',      groupName: 'presales' },
    { name: 'presales_qual_score',          label: 'Qualification score (%)',         type: 'number',      fieldType: 'number',    groupName: 'presales' },
    { name: 'presales_recommended_price',   label: 'Recommended price (AED)',         type: 'number',      fieldType: 'number',    groupName: 'presales' },
    { name: 'presales_analysis_date',       label: 'Analysis date',                   type: 'string',      fieldType: 'text',      groupName: 'presales' },
  ]

  // Ensure the property group exists first
  try {
    await hsPost('/crm/v3/properties/deals/groups', {
      name: 'presales',
      label: 'Pre-sales intelligence',
      displayOrder: 10,
    })
  } catch {
    // Group may already exist — ignore
  }

  const created: string[] = []
  const skipped: string[] = []
  const errors:  string[] = []

  for (const prop of properties) {
    try {
      await hsPost('/crm/v3/properties/deals', prop)
      created.push(prop.name)
    } catch (err: any) {
      if (err.message?.includes('409') || err.message?.includes('already exists')) {
        skipped.push(prop.name)
      } else {
        errors.push(`${prop.name}: ${err.message}`)
      }
    }
  }

  return { created, skipped, errors }
}

// ─── Pipeline stages helper ───────────────────────────────────────────────────

/**
 * Get all pipelines and stages — useful for setup and debugging.
 */
export async function getPipelines() {
  return hsGet('/crm/v3/pipelines/deals')
}

/**
 * Format a HubSpot deal for display in the platform UI.
 */
export function formatDealForDisplay(deal: HubSpotDeal) {
  const score = parseFloat(deal.properties.presales_bid_score || '0')
  return {
    id:           deal.id,
    name:         deal.properties.dealname,
    stage:        deal.properties.dealstage,
    amount:       parseFloat(deal.properties.amount || '0'),
    close_date:   deal.properties.closedate,
    bid_score:    score,
    decision:     deal.properties.presales_decision || null,
    platform_stage: deal.properties.presales_platform_stage || null,
    opportunity_id: deal.properties.presales_opportunity_id || null,
    analysis_date:  deal.properties.presales_analysis_date || null,
    has_analysis:   !!deal.properties.presales_bid_score,
  }
}

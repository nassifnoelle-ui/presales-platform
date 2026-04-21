// ─── HubSpot API client ───────────────────────────────────────────────────────
// Covers: Deals, Properties, Files, Pipelines, Workflows (webhooks)
// Docs: https://developers.hubspot.com/docs/api/overview

const HS_BASE = 'https://api.hubapi.com'

function headers() {
  return {
    'Authorization': `Bearer ${process.env.HUBSPOT_ACCESS_TOKEN}`,
    'Content-Type': 'application/json',
  }
}

async function hs<T>(method: string, path: string, body?: object): Promise<T> {
  const res = await fetch(`${HS_BASE}${path}`, {
    method,
    headers: headers(),
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    const err = await res.text()
    throw new Error(`HubSpot ${method} ${path} → ${res.status}: ${err}`)
  }
  return res.json() as Promise<T>
}

// ─── Deal operations ──────────────────────────────────────────────────────────

export async function getDeal(dealId: string): Promise<HSDeal> {
  return hs<HSDeal>('GET', `/crm/v3/objects/deals/${dealId}?properties=${DEAL_PROPS.join(',')}`)
}

export async function updateDeal(dealId: string, properties: Record<string, string | number>): Promise<void> {
  await hs('PATCH', `/crm/v3/objects/deals/${dealId}`, { properties })
}

export async function createDeal(properties: Record<string, string | number>): Promise<HSDeal> {
  return hs<HSDeal>('POST', '/crm/v3/objects/deals', { properties })
}

export async function searchDeals(filters: HSFilter[]): Promise<{ results: HSDeal[] }> {
  return hs<{ results: HSDeal[] }>('POST', '/crm/v3/objects/deals/search', {
    filterGroups: [{ filters }],
    properties: DEAL_PROPS,
    limit: 50,
  })
}

// ─── File attachment ──────────────────────────────────────────────────────────

export async function attachFileToDeal(dealId: string, fileName: string, fileBuffer: Buffer, mimeType: string): Promise<string> {
  // Step 1: Upload file to HubSpot Files API
  const formData = new FormData()
  const blob = new Blob([fileBuffer], { type: mimeType })
  formData.append('file', blob, fileName)
  formData.append('folderPath', '/pre-sales-platform')
  formData.append('options', JSON.stringify({ access: 'PRIVATE' }))

  const uploadRes = await fetch(`${HS_BASE}/files/v3/files`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${process.env.HUBSPOT_ACCESS_TOKEN}` },
    body: formData,
  })
  if (!uploadRes.ok) throw new Error(`File upload failed: ${await uploadRes.text()}`)
  const uploaded = await uploadRes.json() as { id: string; url: string }

  // Step 2: Associate file with deal via engagement note
  await hs('POST', '/engagements/v1/engagements', {
    engagement: { active: true, type: 'NOTE' },
    associations: { dealIds: [parseInt(dealId)] },
    metadata: {
      body: `📎 Pre-sales platform generated: <a href="${uploaded.url}">${fileName}</a>`,
    },
  })

  return uploaded.url
}

// ─── Pipeline & stage utilities ───────────────────────────────────────────────

export async function getPipelines(): Promise<{ results: HSPipeline[] }> {
  return hs<{ results: HSPipeline[] }>('GET', '/crm/v3/pipelines/deals')
}

export async function getPipelineStages(pipelineId: string): Promise<{ results: HSStage[] }> {
  return hs<{ results: HSStage[] }>('GET', `/crm/v3/pipelines/deals/${pipelineId}/stages`)
}

// ─── Custom property management ───────────────────────────────────────────────

export async function createDealProperty(property: HSPropertyDef): Promise<void> {
  try {
    await hs('POST', '/crm/v3/properties/deals', property)
  } catch (e: any) {
    // Property already exists — update it
    if (e.message.includes('409') || e.message.includes('already exists')) {
      await hs('PATCH', `/crm/v3/properties/deals/${property.name}`, property)
    } else {
      throw e
    }
  }
}

export async function getAllDealProperties(): Promise<{ results: HSPropertyDef[] }> {
  return hs<{ results: HSPropertyDef[] }>('GET', '/crm/v3/properties/deals')
}

// ─── Contacts associated with deal ───────────────────────────────────────────

export async function getDealContacts(dealId: string): Promise<{ results: { id: string }[] }> {
  return hs<{ results: { id: string }[] }>('GET', `/crm/v3/objects/deals/${dealId}/associations/contacts`)
}

// ─── Webhook signature verification ──────────────────────────────────────────

export function verifyWebhookSignature(
  rawBody: string,
  signature: string,
  clientSecret: string
): boolean {
  const crypto = require('crypto')
  const hash = crypto
    .createHmac('sha256', clientSecret)
    .update(rawBody)
    .digest('hex')
  return hash === signature
}

// ─── Type definitions ─────────────────────────────────────────────────────────

export interface HSDeal {
  id: string
  properties: Record<string, string | null>
  createdAt: string
  updatedAt: string
}

export interface HSPipeline {
  id: string
  label: string
  stages: HSStage[]
}

export interface HSStage {
  id: string
  label: string
  displayOrder: number
  metadata: { probability: string }
}

export interface HSFilter {
  propertyName: string
  operator: 'EQ' | 'NEQ' | 'CONTAINS_TOKEN' | 'GT' | 'LT' | 'HAS_PROPERTY' | 'NOT_HAS_PROPERTY'
  value?: string
}

export interface HSPropertyDef {
  name: string
  label: string
  type: 'string' | 'number' | 'enumeration' | 'date' | 'bool'
  fieldType: 'text' | 'number' | 'select' | 'radio' | 'textarea' | 'date' | 'booleancheckbox'
  groupName: string
  description?: string
  options?: { label: string; value: string; displayOrder: number }[]
}

// ─── Standard deal properties we read/write ───────────────────────────────────
export const DEAL_PROPS = [
  'dealname',
  'dealstage',
  'pipeline',
  'amount',
  'closedate',
  'hs_object_id',
  // Custom pre-sales properties (created by setup script)
  'ps_rfp_reference',
  'ps_rfp_text',
  'ps_submission_deadline',
  'ps_bid_decision',
  'ps_qualification_score',
  'ps_compliance_coverage',
  'ps_workstream_owners',
  'ps_cyber_route',
  'ps_platform_opportunity_id',
  'ps_last_sync',
  'ps_quote_standard',
  'ps_quote_lean',
  'ps_quote_premium',
  'ps_approval_stage',
  'ps_client_sector',
]

// ─── Deal stage mapping: HubSpot stage label → platform phase ─────────────────
export const STAGE_TO_PHASE: Record<string, string> = {
  'RFP Received':          'discovery',
  'Qualification':         'qualification',
  'Architecture':          'architecture',
  'Cost Inputs':           'cost_inputs',
  'Pricing':               'pricing',
  'Approval':              'approval',
  'Proposal Sent':         'proposal',
  'Won':                   'won',
  'Lost':                  'lost',
  'No Go':                 'no_go',
}

export const PHASE_TO_STAGE: Record<string, string> = Object.fromEntries(
  Object.entries(STAGE_TO_PHASE).map(([k, v]) => [v, k])
)

'use client'

import { useState, useEffect } from 'react'

const PHASES = [
  { id: 'discovery',     label: 'RFP received',    color: 'bg-blue-50 border-blue-200' },
  { id: 'qualification', label: 'Qualification',   color: 'bg-purple-50 border-purple-200' },
  { id: 'architecture',  label: 'Architecture',    color: 'bg-teal-50 border-teal-200' },
  { id: 'cost_inputs',   label: 'Cost inputs',     color: 'bg-amber-50 border-amber-200' },
  { id: 'pricing',       label: 'Pricing',         color: 'bg-orange-50 border-orange-200' },
  { id: 'approval',      label: 'Approval',        color: 'bg-pink-50 border-pink-200' },
  { id: 'proposal',      label: 'Proposal sent',   color: 'bg-green-50 border-green-200' },
]

interface Deal {
  deal_id: string
  opportunity_id: string
  name: string
  phase: string
  rfp_ref: string
  estimated_value: number
  deadline: string
  qualification_score: number | null
  bid_decision: string | null
  quote_standard: number | null
  approval_stage: number | null
  last_sync: string | null
  has_rfp_text: boolean
}

export default function HubSpotPipelinePage() {
  const [deals, setDeals] = useState<Deal[]>([])
  const [byPhase, setByPhase] = useState<Record<string, Deal[]>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [syncing, setSyncing] = useState<string | null>(null)

  useEffect(() => {
    fetchDeals()
  }, [])

  async function fetchDeals() {
    setLoading(true)
    try {
      const res = await fetch('/api/hubspot/deals')
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setDeals(data.deals)
      setByPhase(data.by_phase)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  function formatAED(n: number) {
    return 'AED ' + Math.round(n).toLocaleString('en-AE')
  }

  function decisionColor(d: string | null) {
    if (!d) return 'bg-gray-100 text-gray-500'
    if (d === 'Proceed') return 'bg-green-100 text-green-700'
    if (d === 'Proceed with Caution') return 'bg-yellow-100 text-yellow-700'
    return 'bg-red-100 text-red-700'
  }

  function scoreColor(s: number | null) {
    if (!s) return 'text-gray-400'
    if (s >= 80) return 'text-green-600'
    if (s >= 60) return 'text-yellow-600'
    return 'text-red-600'
  }

  return (
    <div className="min-h-screen bg-gray-50 font-sans text-sm">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-3 flex items-center gap-3 sticky top-0 z-10">
        <div className="w-7 h-7 bg-orange-100 rounded-md flex items-center justify-center text-xs font-semibold text-orange-700">H</div>
        <span className="font-semibold text-gray-900">HubSpot pipeline</span>
        <span className="text-xs text-gray-400">Pre-Sales / Bids · {deals.length} active deals</span>
        <div className="flex-1" />
        <button onClick={fetchDeals} className="text-xs text-gray-500 hover:text-gray-800 bg-gray-100 px-3 py-1.5 rounded-lg">
          Refresh
        </button>
        <a href="/" className="text-xs text-blue-600 hover:text-blue-800 bg-blue-50 px-3 py-1.5 rounded-lg">
          → Platform
        </a>
      </div>

      {error && (
        <div className="max-w-7xl mx-auto px-4 pt-4">
          <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-2 text-xs text-red-700">
            ⚠ {error} — check HUBSPOT_ACCESS_TOKEN in .env.local
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-64 text-sm text-gray-400">
          <div className="w-5 h-5 border-2 border-gray-200 border-t-blue-500 rounded-full animate-spin mr-3" />
          Loading deals from HubSpot…
        </div>
      ) : (
        <div className="px-4 py-5 overflow-x-auto">
          <div className="flex gap-3 min-w-max">
            {PHASES.map(phase => {
              const phaseDeals = byPhase[phase.id] || []
              return (
                <div key={phase.id} className="w-64 flex-shrink-0">
                  {/* Column header */}
                  <div className={`border rounded-lg px-3 py-2 mb-2 ${phase.color}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-700">{phase.label}</span>
                      <span className="text-xs text-gray-500 bg-white rounded-full px-2 py-0.5">{phaseDeals.length}</span>
                    </div>
                  </div>

                  {/* Deal cards */}
                  <div className="flex flex-col gap-2">
                    {phaseDeals.map(deal => (
                      <div key={deal.deal_id} className="bg-white border border-gray-200 rounded-xl p-3 hover:border-gray-300 transition-colors">
                        <div className="font-semibold text-gray-900 text-xs mb-1 truncate" title={deal.name}>
                          {deal.name || 'Unnamed deal'}
                        </div>

                        {deal.rfp_ref && (
                          <div className="text-xs text-gray-400 font-mono mb-2">{deal.rfp_ref}</div>
                        )}

                        <div className="flex flex-col gap-1 mb-2">
                          {deal.estimated_value > 0 && (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-gray-500">Value</span>
                              <span className="font-medium text-gray-900">{formatAED(deal.estimated_value)}</span>
                            </div>
                          )}
                          {deal.deadline && (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-gray-500">Deadline</span>
                              <span className="text-gray-700">{deal.deadline}</span>
                            </div>
                          )}
                          {deal.qualification_score !== null && (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-gray-500">Qual score</span>
                              <span className={`font-semibold ${scoreColor(deal.qualification_score)}`}>
                                {deal.qualification_score}%
                              </span>
                            </div>
                          )}
                          {deal.quote_standard !== null && (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-gray-500">Standard quote</span>
                              <span className="font-medium text-gray-900">{formatAED(deal.quote_standard)}</span>
                            </div>
                          )}
                        </div>

                        {deal.bid_decision && (
                          <div className={`text-xs px-2 py-0.5 rounded-full inline-block mb-2 ${decisionColor(deal.bid_decision)}`}>
                            {deal.bid_decision}
                          </div>
                        )}

                        <div className="flex gap-1.5 mt-2">
                          <a
                            href={`/?deal_id=${deal.deal_id}&opportunity_id=${deal.opportunity_id}`}
                            className="flex-1 text-center text-xs bg-blue-50 text-blue-700 px-2 py-1 rounded-lg hover:bg-blue-100 transition-colors"
                          >
                            Open in platform
                          </a>
                          <a
                            href={`https://app.hubspot.com/contacts/${process.env.NEXT_PUBLIC_HUBSPOT_PORTAL_ID}/deal/${deal.deal_id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs bg-orange-50 text-orange-700 px-2 py-1 rounded-lg hover:bg-orange-100 transition-colors"
                          >
                            HS ↗
                          </a>
                        </div>

                        {deal.last_sync && (
                          <div className="text-xs text-gray-300 mt-1.5">
                            Synced {new Date(deal.last_sync).toLocaleDateString('en-AE')}
                          </div>
                        )}
                      </div>
                    ))}

                    {phaseDeals.length === 0 && (
                      <div className="border border-dashed border-gray-200 rounded-xl p-4 text-center text-xs text-gray-400">
                        No deals in this stage
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

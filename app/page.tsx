'use client'

import { useState } from 'react'
import type {
  AIAnalysisResponse, ArchitectureDefinition, CyberRoute,
  TeamInput, TeamKey, PricingOutput, CostEngineOutput
} from '@/types'
import { SCORING_CRITERIA, TEAMS, MARGIN_RULES } from '@/lib/constants'
import { formatAED, formatPct } from '@/lib/pricing-engine'

// ─── Phase definitions ────────────────────────────────────────────────────────
type Phase = 'discovery' | 'qualification' | 'architecture' | 'cost_inputs' | 'pricing' | 'approval'

const PHASES: { id: Phase; label: string; short: string }[] = [
  { id: 'discovery',     label: 'Discovery',            short: '1' },
  { id: 'qualification', label: 'Qualification',        short: '2' },
  { id: 'architecture',  label: 'Architecture',         short: '3' },
  { id: 'cost_inputs',   label: 'Cost inputs',          short: '4' },
  { id: 'pricing',       label: 'Pricing & quote',      short: '5' },
  { id: 'approval',      label: 'Approval workflow',    short: '6' },
]

// ─── Styles (inline Tailwind-compatible) ─────────────────────────────────────
const s = {
  app:        'min-h-screen bg-gray-50 font-sans text-sm text-gray-900',
  topbar:     'bg-white border-b border-gray-200 px-4 py-2.5 flex items-center gap-3 sticky top-0 z-50',
  logo:       'w-7 h-7 bg-blue-100 rounded-md flex items-center justify-center text-xs font-semibold text-blue-700 flex-shrink-0',
  appName:    'text-sm font-semibold text-gray-900',
  phaseNav:   'bg-white border-b border-gray-200 px-4 flex gap-0 overflow-x-auto',
  phaseBtn:   'flex items-center gap-1.5 px-3 py-2.5 text-xs text-gray-500 border-b-2 border-transparent whitespace-nowrap cursor-pointer hover:text-gray-800 transition-colors',
  phaseActive:'flex items-center gap-1.5 px-3 py-2.5 text-xs text-gray-900 font-semibold border-b-2 border-gray-900 whitespace-nowrap cursor-pointer',
  phaseDone:  'flex items-center gap-1.5 px-3 py-2.5 text-xs text-green-600 border-b-2 border-transparent whitespace-nowrap cursor-pointer hover:text-green-700',
  main:       'max-w-6xl mx-auto px-4 py-5 flex flex-col gap-4',
  card:       'bg-white border border-gray-200 rounded-xl p-4',
  cardTitle:  'text-xs font-semibold text-gray-400 tracking-wide uppercase mb-3',
  grid2:      'grid grid-cols-2 gap-3',
  grid3:      'grid grid-cols-3 gap-3',
  grid4:      'grid grid-cols-4 gap-3',
  label:      'text-xs text-gray-500 mb-1',
  input:      'w-full text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 bg-gray-50 text-gray-900 focus:outline-none focus:border-blue-400',
  textarea:   'w-full text-xs border border-gray-200 rounded-lg px-2.5 py-2 bg-gray-50 text-gray-900 focus:outline-none focus:border-blue-400 resize-none',
  select:     'w-full text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 bg-gray-50 text-gray-900 focus:outline-none focus:border-blue-400',
  btnPrimary: 'bg-blue-600 text-white text-xs font-semibold px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer border-0',
  btnSecond:  'bg-white text-gray-600 text-xs font-medium px-3 py-2 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors cursor-pointer',
  btnDanger:  'bg-white text-red-600 text-xs font-medium px-3 py-2 rounded-lg border border-red-200 hover:bg-red-50 transition-colors cursor-pointer',
  btnSuccess: 'bg-green-600 text-white text-xs font-semibold px-4 py-2 rounded-lg hover:bg-green-700 transition-colors cursor-pointer border-0',
  metric:     'bg-gray-50 rounded-lg p-3',
  mLabel:     'text-xs text-gray-500 mb-1',
  mVal:       'text-lg font-semibold text-gray-900',
  mSub:       'text-xs text-gray-400 mt-0.5',
  pill:       'text-xs px-2 py-0.5 rounded-full inline-block',
  pillGreen:  'bg-green-100 text-green-800',
  pillYellow: 'bg-yellow-100 text-yellow-800',
  pillRed:    'bg-red-100 text-red-800',
  pillBlue:   'bg-blue-100 text-blue-800',
  pillGray:   'bg-gray-100 text-gray-600',
  infoBar:    'bg-blue-50 border border-blue-100 rounded-lg px-3 py-2 text-xs text-blue-800',
  warnBar:    'bg-yellow-50 border border-yellow-200 rounded-lg px-3 py-2 text-xs text-yellow-800 flex items-center gap-2',
  row:        'flex items-center gap-2',
  divider:    'border-t border-gray-100 my-2',
  tableHead:  'text-xs font-medium text-gray-400 uppercase tracking-wide pb-1',
  tableRow:   'flex items-center gap-2 py-1.5 border-b border-gray-50 last:border-0 text-xs',
  spinner:    'w-4 h-4 border-2 border-gray-200 border-t-blue-600 rounded-full animate-spin flex-shrink-0',
}

// ─── Default form values ──────────────────────────────────────────────────────
const DEFAULT_ARCH: ArchitectureDefinition = {
  opportunity_id: '',
  tech_stack: 'ASP.NET / Umbraco CMS + Oracle APEX / ORDS',
  hosting: 'On-premise — Ajman Digital Government infrastructure',
  key_integrations: 'UAEPASS OAuth 2.0/OIDC · Oracle Fusion Procurement · HubSpot CRM',
  security_requirements: 'WAF (OWASP CRS 3.x) · TLS 1.3 · UAE IA standards · WCAG 2.1 AAA',
  cyber_route: 'dual',
  delivery_timeline: '27 weeks + 4-week hypercare',
  input_deadline: '',
  solution_architect: '',
  notes: '',
  signed_off: false,
}

const SAMPLE_RFP = `The Department of Finance – Ajman invites proposals for unified website and supplier portal development (RFP DOF-IT-WEB-2026-001). Scope: UAE Design System compliance across both platforms, Oracle APEX Universal Theme development, Umbraco CMS configuration and content migration, UAEPASS OAuth 2.0/OIDC integration with SSO across platforms, reverse proxy deployment to shield Oracle ORDS from public internet, WAF with OWASP CRS 3.x, WCAG 2.1 AA accessibility with People of Determination innovations exceeding AAA, bilingual Arabic/English AI chatbot with NLU, unified search across Umbraco and APEX, enterprise monitoring dashboard, and 27-week delivery. Evaluation: Technical Approach 35%, Team Qualifications 30%, Solution & Innovation 25%, Project Plan 10%. Bid bond 5% of contract value required. 12-month warranty post go-live. Mandatory: UAE trade licence, 5+ years experience, 2+ Oracle APEX projects, 2+ Umbraco projects, 1+ UAE government project in last 3 years.`

// ─────────────────────────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────────────────────────
export default function PreSalesPlatform() {
  const [phase, setPhase]         = useState<Phase>('discovery')
  const [completedPhases, setCompleted] = useState<Set<Phase>>(new Set())
  const [loading, setLoading]     = useState(false)
  const [error, setError]         = useState('')

  // Discovery form
  const [oppName, setOppName]     = useState('')
  const [client, setClient]       = useState('')
  const [sector, setSector]       = useState('')
  const [estValue, setEstValue]   = useState('')
  const [deadline, setDeadline]   = useState('')
  const [rfpRef, setRfpRef]       = useState('')
  const [rfpText, setRfpText]     = useState('')

  // Analysis results
  const [analysis, setAnalysis]   = useState<AIAnalysisResponse | null>(null)

  // Architecture
  const [arch, setArch]           = useState<ArchitectureDefinition>(DEFAULT_ARCH)

  // Team inputs (simplified — real app stores per-team)
  const [teamSubmitted, setTeamSubmitted] = useState<Record<TeamKey, boolean>>({
    infrastructure: false, procurement: false, cybersecurity: false,
    hr: false, support: false, development: false,
  })

  // Pricing
  const [margins, setMargins]     = useState({ lean: 0.22, standard: 0.30, premium: 0.38 })
  const [pricingResult, setPricing] = useState<{ cost: CostEngineOutput; pricing: PricingOutput } | null>(null)
  const [pricingLoading, setPricingLoading] = useState(false)

  // ── Helpers ─────────────────────────────────────────────────────────────────
  const complete = (p: Phase) => setCompleted(prev => new Set([...prev, p]))
  const phaseClass = (p: Phase) => {
    if (p === phase) return s.phaseActive
    if (completedPhases.has(p)) return s.phaseDone
    return s.phaseBtn
  }
  const decisionColor = (d: string) => {
    if (d === 'Proceed') return s.pillGreen
    if (d === 'Proceed with Caution') return s.pillYellow
    return s.pillRed
  }
  const scoreColor = (score: number) =>
    score >= 4 ? 'text-green-600' : score >= 3 ? 'text-yellow-600' : 'text-red-600'
  const allTeamsIn = Object.values(teamSubmitted).every(Boolean)

  // ── Run AI analysis ──────────────────────────────────────────────────────────
  async function runAnalysis() {
    const text = rfpText.trim() || SAMPLE_RFP
    if (!rfpText.trim()) setRfpText(SAMPLE_RFP)
    setLoading(true); setError('')
    try {
      const res = await fetch('/api/analyse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rfp_text: text,
          client: client || 'Department of Finance – Ajman',
          ref:    rfpRef || 'DOF-IT-WEB-2026-001',
          sector: sector || 'Government',
          estimated_value: estValue || '1,200,000',
          deadline: deadline || '30 Mar 2026',
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setAnalysis(data.analysis)
      // Pre-fill from AI hints
      if (data.analysis.architecture_hints) {
        setArch(prev => ({ ...prev, ...data.analysis.architecture_hints }))
      }
      complete('discovery')
      setPhase('qualification')
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  // ── Run pricing ───────────────────────────────────────────────────────────────
  async function runPricing() {
    setPricingLoading(true); setError('')
    // Build mock team inputs (real app: stored in DB)
    const mockInputs = {
      development:    { items: [{ amount: 241500, type: 'one_time' }, { amount: 4000, type: 'recurring' }], total: 245500 },
      hr:             { items: [{ amount: 92250, type: 'one_time' }], total: 92250 },
      infrastructure: { items: [{ amount: 68000, type: 'one_time' }, { amount: 5000, type: 'recurring' }], total: 73000 },
      cybersecurity:  { items: [{ amount: 169300, type: 'one_time' }, { amount: 32200, type: 'recurring' }], total: 201500 },
      procurement:    { items: [{ amount: 15000, type: 'one_time' }, { amount: 60000, type: 'recurring' }], total: 75000 },
      support:        { items: [{ amount: 28000, type: 'one_time' }, { amount: 14500, type: 'recurring' }], total: 42500 },
    }
    try {
      const res = await fetch('/api/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          team_inputs: mockInputs,
          margins,
          qual_score: analysis?.scorecard.total_weighted_score || 74,
          pricing_rationale: 'Standard government project',
          opportunity_id: rfpRef || 'DOF-IT-WEB-2026-001',
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setPricing(data)
      complete('pricing')
    } catch (e: any) {
      setError(e.message)
    } finally {
      setPricingLoading(false)
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div className={s.app}>
      {/* Topbar */}
      <div className={s.topbar}>
        <div className={s.logo}>E</div>
        <span className={s.appName}>Pre-sales AI agent</span>
        <div className="flex-1" />
        {oppName && <span className="text-xs text-gray-400 bg-gray-100 px-2 py-1 rounded-md">{oppName}</span>}
        <span className="text-xs text-gray-400">Emaratech · Internal</span>
      </div>

      {/* Phase navigation */}
      <div className={s.phaseNav}>
        {PHASES.map(p => (
          <button key={p.id} className={phaseClass(p.id)} onClick={() => {
            if (completedPhases.has(p.id) || p.id === phase) setPhase(p.id)
          }}>
            <span className={`w-4 h-4 rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0 ${
              completedPhases.has(p.id) ? 'bg-green-100 text-green-700' :
              p.id === phase ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-500'
            }`}>{completedPhases.has(p.id) ? '✓' : p.short}</span>
            {p.label}
          </button>
        ))}
      </div>

      {/* Error bar */}
      {error && (
        <div className="max-w-6xl mx-auto px-4 pt-3">
          <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-xs text-red-700 flex items-center gap-2">
            <span>⚠</span> {error}
            <button className="ml-auto text-red-500 hover:text-red-700" onClick={() => setError('')}>✕</button>
          </div>
        </div>
      )}

      <div className={s.main}>
        {/* ══ PHASE 1: DISCOVERY ══════════════════════════════════════════════ */}
        {phase === 'discovery' && (
          <>
            <div className={s.card}>
              <div className={s.cardTitle}>Phase 1 — Discovery & requirement capture</div>
              <div className={s.grid3} style={{ marginBottom: 12 }}>
                <div><div className={s.label}>Opportunity name</div>
                  <input className={s.input} value={oppName} onChange={e => setOppName(e.target.value)} placeholder="e.g. DOF Website Redevelopment" /></div>
                <div><div className={s.label}>Client name</div>
                  <input className={s.input} value={client} onChange={e => setClient(e.target.value)} placeholder="e.g. Dept of Finance – Ajman" /></div>
                <div><div className={s.label}>RFP reference</div>
                  <input className={s.input} value={rfpRef} onChange={e => setRfpRef(e.target.value)} placeholder="e.g. DOF-IT-WEB-2026-001" /></div>
              </div>
              <div className={s.grid3} style={{ marginBottom: 12 }}>
                <div><div className={s.label}>Client sector</div>
                  <input className={s.input} value={sector} onChange={e => setSector(e.target.value)} placeholder="e.g. Government" /></div>
                <div><div className={s.label}>Estimated value (AED)</div>
                  <input className={s.input} value={estValue} onChange={e => setEstValue(e.target.value)} placeholder="e.g. 1,200,000" /></div>
                <div><div className={s.label}>Proposal deadline</div>
                  <input className={s.input} value={deadline} onChange={e => setDeadline(e.target.value)} placeholder="e.g. 30 Mar 2026" /></div>
              </div>
              <div style={{ marginBottom: 12 }}>
                <div className={s.label}>RFP text — paste scope, requirements, and evaluation criteria</div>
                <textarea className={s.textarea} rows={7} value={rfpText} onChange={e => setRfpText(e.target.value)}
                  placeholder="Paste full RFP text here. The AI agent will extract requirements, run the 24-criterion qualification scoring model, suggest architecture, and draft proposal sections. If left empty, a sample RFP is loaded automatically." />
              </div>
              <div className="flex items-center gap-3">
                <button className={s.btnPrimary} onClick={runAnalysis} disabled={loading}>
                  {loading ? 'AI agent running…' : 'Run AI agent'}
                </button>
                {loading && <div className={s.spinner} />}
                <span className="text-xs text-gray-400">Extracts requirements · runs qualification · suggests architecture · drafts proposal</span>
              </div>
            </div>

            {analysis && (
              <div className={s.card}>
                <div className={s.cardTitle}>Discovery output — AI extracted summary</div>
                <div className={s.grid4} style={{ marginBottom: 12 }}>
                  <div className={s.metric}><div className={s.mLabel}>Requirements found</div><div className={s.mVal}>{analysis.scorecard.criteria.length}</div><div className={s.mSub}>across 6 categories</div></div>
                  <div className={s.metric}><div className={s.mLabel}>Bid score</div><div className={`${s.mVal} ${analysis.scorecard.total_weighted_score >= 80 ? 'text-green-600' : analysis.scorecard.total_weighted_score >= 60 ? 'text-yellow-600' : 'text-red-600'}`}>{analysis.scorecard.total_weighted_score}%</div><div className={s.mSub}>{analysis.scorecard.decision}</div></div>
                  <div className={s.metric}><div className={s.mLabel}>Key risks</div><div className={s.mVal}>{analysis.scorecard.risk_flags.length}</div><div className={s.mSub}>flagged by AI</div></div>
                  <div className={s.metric}><div className={s.mLabel}>Deadline</div><div className="text-sm font-semibold text-gray-900">{analysis.summary.deadline}</div><div className={s.mSub}>Est: {analysis.summary.est_value}</div></div>
                </div>
                <div>
                  <div className={s.label} style={{ marginBottom: 6 }}>Key requirements extracted</div>
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.summary.key_requirements.map((r, i) => (
                      <span key={i} className={`${s.pill} ${s.pillBlue}`}>{r}</span>
                    ))}
                  </div>
                </div>
                {analysis.scorecard.risk_flags.length > 0 && (
                  <div style={{ marginTop: 10 }}>
                    {analysis.scorecard.risk_flags.map((f, i) => (
                      <div key={i} className={s.warnBar} style={{ marginBottom: 4 }}>⚠ {f}</div>
                    ))}
                  </div>
                )}
                <div className="flex gap-2 mt-3">
                  <button className={s.btnPrimary} onClick={() => setPhase('qualification')}>View qualification scorecard →</button>
                </div>
              </div>
            )}
          </>
        )}

        {/* ══ PHASE 2: QUALIFICATION ══════════════════════════════════════════ */}
        {phase === 'qualification' && analysis && (
          <>
            <div className={s.grid4}>
              <div className={s.metric}><div className={s.mLabel}>Weighted score</div><div className={`${s.mVal} ${decisionColor(analysis.scorecard.decision).includes('green') ? 'text-green-600' : decisionColor(analysis.scorecard.decision).includes('yellow') ? 'text-yellow-600' : 'text-red-600'}`}>{analysis.scorecard.total_weighted_score}%</div><div className={s.mSub}>Threshold: ≥80% proceed</div></div>
              <div className={s.metric}><div className={s.mLabel}>Avg raw score</div><div className={s.mVal}>{analysis.scorecard.avg_raw_score}/5</div><div className={s.mSub}>1–5 scale per criterion</div></div>
              <div className={s.metric}><div className={s.mLabel}>Low-scoring criteria</div><div className={s.mVal}>{analysis.scorecard.low_scoring_count}</div><div className={s.mSub}>Scored below 3</div></div>
              <div className={s.metric}><div className={s.mLabel}>Stage gate 1 decision</div><div className="text-sm font-semibold mt-0.5"><span className={`${s.pill} ${decisionColor(analysis.scorecard.decision)}`}>{analysis.scorecard.decision}</span></div><div className={s.mSub}>Sales Manager sign-off req.</div></div>
            </div>

            <div className={s.infoBar}>{analysis.scorecard.rationale}</div>

            <div className={s.grid2}>
              {/* Category scores */}
              <div className={s.card}>
                <div className={s.cardTitle}>Category averages</div>
                {analysis.scorecard.category_averages.map(cat => (
                  <div key={cat.name} className="flex items-center gap-3 mb-2">
                    <span className="text-xs text-gray-600 w-40 flex-shrink-0">{cat.name}</span>
                    <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div className={`h-1.5 rounded-full ${cat.avg >= 4 ? 'bg-green-500' : cat.avg >= 3 ? 'bg-yellow-400' : 'bg-red-400'}`}
                        style={{ width: `${(cat.avg / 5) * 100}%` }} />
                    </div>
                    <span className={`text-xs font-semibold w-6 text-right ${scoreColor(cat.avg)}`}>{cat.avg.toFixed(1)}</span>
                  </div>
                ))}
              </div>

              {/* Criteria detail */}
              <div className={s.card} style={{ maxHeight: 340, overflowY: 'auto' }}>
                <div className={s.cardTitle}>All 24 criteria</div>
                {analysis.scorecard.criteria.map((c, i) => (
                  <div key={i} className={s.tableRow}>
                    <span className="text-gray-400 w-24 flex-shrink-0 text-xs">{c.category.split(' ')[0]}</span>
                    <span className="flex-1 text-gray-700">{c.criterion}</span>
                    <span className={`text-xs font-semibold w-6 text-right flex-shrink-0 ${scoreColor(c.score)}`}>{c.score}</span>
                    <span className="text-gray-400 w-8 text-right flex-shrink-0">{c.weight}%</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <button className={s.btnSecond} onClick={() => setPhase('discovery')}>← Back</button>
              <button className={s.btnPrimary} onClick={() => { complete('qualification'); setPhase('architecture') }}>
                Approve stage gate 1 · proceed to architecture →
              </button>
              {analysis.scorecard.decision === 'Reject' && (
                <button className={s.btnDanger}>Flag as no-go</button>
              )}
            </div>
          </>
        )}

        {/* ══ PHASE 3: ARCHITECTURE ══════════════════════════════════════════ */}
        {phase === 'architecture' && (
          <>
            <div className={s.infoBar}>Architecture definition locks the scope and triggers parallel dispatch to all 6 teams simultaneously. Cybersecurity routing determines whether the sister company, vendor, or both are engaged.</div>

            <div className={s.card}>
              <div className={s.cardTitle}>Architecture definition — solution architect completes</div>
              <div className={s.grid2} style={{ marginBottom: 10 }}>
                <div><div className={s.label}>Proposed technology stack</div>
                  <input className={s.input} value={arch.tech_stack} onChange={e => setArch(p => ({...p, tech_stack: e.target.value}))} /></div>
                <div><div className={s.label}>Hosting environment</div>
                  <input className={s.input} value={arch.hosting} onChange={e => setArch(p => ({...p, hosting: e.target.value}))} /></div>
              </div>
              <div className={s.grid2} style={{ marginBottom: 10 }}>
                <div><div className={s.label}>Key integrations</div>
                  <input className={s.input} value={arch.key_integrations} onChange={e => setArch(p => ({...p, key_integrations: e.target.value}))} /></div>
                <div><div className={s.label}>Security & compliance requirements</div>
                  <input className={s.input} value={arch.security_requirements} onChange={e => setArch(p => ({...p, security_requirements: e.target.value}))} /></div>
              </div>
              <div className={s.grid3} style={{ marginBottom: 10 }}>
                <div><div className={s.label}>Delivery timeline</div>
                  <input className={s.input} value={arch.delivery_timeline} onChange={e => setArch(p => ({...p, delivery_timeline: e.target.value}))} /></div>
                <div><div className={s.label}>Input submission deadline</div>
                  <input className={s.input} value={arch.input_deadline} onChange={e => setArch(p => ({...p, input_deadline: e.target.value}))} placeholder="Date all teams must submit by" /></div>
                <div><div className={s.label}>Solution architect</div>
                  <input className={s.input} value={arch.solution_architect} onChange={e => setArch(p => ({...p, solution_architect: e.target.value}))} placeholder="Assigned architect name" /></div>
              </div>
              <div style={{ marginBottom: 10 }}>
                <div className={s.label}>Cybersecurity routing decision</div>
                <div className="flex gap-4 mt-1">
                  {(['sister', 'vendor', 'dual'] as CyberRoute[]).map(r => (
                    <label key={r} className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                      <input type="radio" name="cyber" checked={arch.cyber_route === r} onChange={() => setArch(p => ({...p, cyber_route: r}))} />
                      {r === 'sister' ? 'Sister company (direct SLA)' : r === 'vendor' ? 'External vendor (via procurement)' : 'Dual-track — both in parallel'}
                    </label>
                  ))}
                </div>
                {arch.cyber_route === 'dual' && (
                  <div className={s.warnBar} style={{ marginTop: 8 }}>⚠ Dual-track: sister company submits via portal + pre-sales enters vendor quote on their behalf. Management selects per service line before cost engine runs.</div>
                )}
              </div>
              <div><div className={s.label}>Architecture notes for all teams</div>
                <textarea className={s.textarea} rows={2} value={arch.notes} onChange={e => setArch(p => ({...p, notes: e.target.value}))} placeholder="Any specific notes relevant to team cost inputs" /></div>
            </div>

            <div className={s.card}>
              <div className={s.cardTitle}>Team dispatch preview — sent simultaneously on sign-off</div>
              <div className={s.grid3}>
                {(Object.entries(TEAMS) as [TeamKey, typeof TEAMS[TeamKey]][]).map(([key, t]) => (
                  <div key={key} className="bg-gray-50 rounded-lg p-3 text-xs">
                    <div className="font-semibold text-gray-900 mb-0.5">{t.label}</div>
                    <div className="text-gray-500">Owner: {t.owner}</div>
                    <div className="text-gray-400 mt-1">Notified via platform + email · deadline: {arch.input_deadline || 'TBD'}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button className={s.btnSecond} onClick={() => setPhase('qualification')}>← Back</button>
              <button className={s.btnSuccess} onClick={() => { complete('architecture'); setPhase('cost_inputs') }}>
                Sign off &amp; dispatch to all 6 teams →
              </button>
              <span className="text-xs text-gray-400">Locks architecture · creates input tasks · starts deadline clock</span>
            </div>
          </>
        )}

        {/* ══ PHASE 4: COST INPUTS ════════════════════════════════════════════ */}
        {phase === 'cost_inputs' && (
          <>
            <div className={s.grid4}>
              <div className={s.metric}><div className={s.mLabel}>Inputs received</div><div className={s.mVal}>{Object.values(teamSubmitted).filter(Boolean).length} / 6</div><div className={s.mSub}>{allTeamsIn ? 'All submitted' : 'Pending inputs'}</div></div>
              <div className={s.metric}><div className={s.mLabel}>Cost confirmed so far</div><div className="text-sm font-semibold text-gray-900 mt-0.5">AED 423,750</div><div className={s.mSub}>3 teams submitted</div></div>
              <div className={s.metric}><div className={s.mLabel}>Deadline</div><div className="text-sm font-semibold text-gray-900 mt-0.5">{arch.input_deadline || 'Not set'}</div><div className={s.mSub}>All teams</div></div>
              <div className={s.metric}><div className={s.mLabel}>Cost engine</div><div className="text-sm font-semibold text-gray-900 mt-0.5">{allTeamsIn ? 'Unlocked' : 'Locked'}</div><div className={s.mSub}>{allTeamsIn ? 'Ready to run' : `Awaiting ${6 - Object.values(teamSubmitted).filter(Boolean).length} teams`}</div></div>
            </div>

            {!allTeamsIn && (
              <div className={s.warnBar}>⚠ Pricing is blocked until all 6 teams submit. Cost engine cannot run with incomplete inputs.</div>
            )}

            <div className={s.grid3}>
              {(Object.entries(TEAMS) as [TeamKey, typeof TEAMS[TeamKey]][]).map(([key, t]) => (
                <div key={key} className={`${s.card} border ${teamSubmitted[key] ? 'border-green-200' : 'border-gray-200'}`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-gray-900">{t.label}</span>
                    <span className={`${s.pill} ${teamSubmitted[key] ? s.pillGreen : s.pillYellow}`}>
                      {teamSubmitted[key] ? 'Submitted' : 'Pending'}
                    </span>
                  </div>
                  <div className="text-xs text-gray-500 mb-3">{t.owner}</div>
                  {key === 'cybersecurity' && arch.cyber_route === 'dual' && (
                    <div className="text-xs text-purple-700 bg-purple-50 rounded-md px-2 py-1 mb-2">Dual-track — sister co. portal + vendor quote via pre-sales</div>
                  )}
                  <div className="h-1 bg-gray-100 rounded-full overflow-hidden mb-3">
                    <div className={`h-1 rounded-full ${teamSubmitted[key] ? 'bg-green-500' : 'bg-gray-200'}`} style={{ width: teamSubmitted[key] ? '100%' : '0%', transition: 'width 0.3s' }} />
                  </div>
                  <button
                    className={teamSubmitted[key] ? s.btnSecond : s.btnPrimary}
                    onClick={() => setTeamSubmitted(p => ({...p, [key]: !p[key]}))}
                  >
                    {teamSubmitted[key] ? 'Mark as pending' : 'Mark as submitted'}
                  </button>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <button className={s.btnSecond} onClick={() => setPhase('architecture')}>← Back</button>
              <button className={s.btnPrimary} disabled={!allTeamsIn} onClick={() => { complete('cost_inputs'); setPhase('pricing') }}>
                All inputs confirmed · run cost engine →
              </button>
            </div>
          </>
        )}

        {/* ══ PHASE 5: PRICING ════════════════════════════════════════════════ */}
        {phase === 'pricing' && (
          <>
            <div className={s.card}>
              <div className={s.cardTitle}>Margin inputs — drag to adjust (floor enforced at API layer)</div>
              {(['lean', 'standard', 'premium'] as const).map(tier => {
                const rules = { lean: MARGIN_RULES.LEAN, standard: MARGIN_RULES.STANDARD, premium: MARGIN_RULES.PREMIUM }[tier]
                const isValid = margins[tier] >= rules.min && margins[tier] <= rules.max
                return (
                  <div key={tier} className="flex items-center gap-4 mb-3">
                    <span className="text-xs text-gray-600 w-24 capitalize flex-shrink-0">{tier} margin</span>
                    <input type="range" min={rules.min} max={rules.max} step={0.01} value={margins[tier]}
                      onChange={e => setMargins(p => ({...p, [tier]: parseFloat(e.target.value)}))}
                      className="flex-1" />
                    <span className={`text-xs font-semibold w-10 ${isValid ? 'text-gray-900' : 'text-red-600'}`}>{formatPct(margins[tier])}</span>
                    <span className="text-xs text-gray-400 w-32 flex-shrink-0">Floor: {formatPct(rules.min)} · Ceiling: {formatPct(rules.max)}</span>
                  </div>
                )
              })}
              <div className="flex gap-3 mt-4">
                <button className={s.btnPrimary} onClick={runPricing} disabled={pricingLoading}>
                  {pricingLoading ? 'Running pricing engine…' : 'Run pricing engine'}
                </button>
                {pricingLoading && <div className={s.spinner} />}
              </div>
            </div>

            {pricingResult && (
              <>
                <div className={s.grid4}>
                  <div className={s.metric}><div className={s.mLabel}>Total internal cost</div><div className="text-sm font-semibold text-gray-900 mt-0.5">{formatAED(pricingResult.cost.grand_total)}</div><div className={s.mSub}>Before margin</div></div>
                  <div className={s.metric}><div className={s.mLabel}>Risk loading</div><div className="text-sm font-semibold text-gray-900 mt-0.5">{formatPct(pricingResult.pricing.risk_loading)}</div><div className={s.mSub}>Based on qual score</div></div>
                  <div className={s.metric}><div className={s.mLabel}>Market position</div><div className="text-sm font-semibold text-gray-900 mt-0.5">{pricingResult.pricing.competitiveness}</div><div className={s.mSub}>{pricingResult.pricing.benchmark_position.split(' — ')[0]}</div></div>
                  <div className={s.metric}><div className={s.mLabel}>Recommended tier</div><div className="text-sm font-semibold text-green-700 mt-0.5">Standard</div><div className={s.mSub}>{formatAED(pricingResult.pricing.quotes[1].client_price)}</div></div>
                </div>

                <div className="flex gap-3">
                  {pricingResult.pricing.quotes.map((q, i) => (
                    <div key={q.tier} className={`flex-1 border rounded-xl p-4 ${i === 1 ? 'border-blue-300 border-2' : 'border-gray-200'}`}>
                      {i === 1 && <div className={`${s.pill} ${s.pillBlue} mb-2`}>Recommended</div>}
                      <div className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Option {String.fromCharCode(65+i)} · {q.tier}</div>
                      <div className="text-xl font-semibold text-gray-900 my-2">{formatAED(q.client_price)}</div>
                      <div className="text-xs text-gray-500 mb-3">{formatPct(q.margin_pct)} margin · {formatAED(q.gross_profit)} GP · {q.timeline}</div>
                      <div className="flex flex-col gap-1">
                        {q.scope_items.map((item, j) => (
                          <div key={j} className="flex items-start gap-1.5 text-xs text-gray-600">
                            <span className="w-1 h-1 rounded-full bg-gray-400 flex-shrink-0 mt-1.5" />
                            {item}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2">
                  <button className={s.btnSecond} onClick={() => setPhase('cost_inputs')}>← Back</button>
                  <button className={s.btnSuccess} onClick={() => { complete('pricing'); setPhase('approval') }}>
                    Submit Standard option for approval →
                  </button>
                </div>
              </>
            )}
          </>
        )}

        {/* ══ PHASE 6: APPROVAL ═══════════════════════════════════════════════ */}
        {phase === 'approval' && (
          <>
            <div className={s.infoBar}>Quote submitted for approval. Each stage must complete fully before the next begins. Parallel approvers within a stage are notified simultaneously.</div>

            <div className={s.grid4}>
              <div className={s.metric}><div className={s.mLabel}>Current stage</div><div className={s.mVal}>1</div><div className={s.mSub}>Pre-sales review</div></div>
              <div className={s.metric}><div className={s.mLabel}>Total stages</div><div className={s.mVal}>4</div><div className={s.mSub}>Sequential gates</div></div>
              <div className={s.metric}><div className={s.mLabel}>Quote version</div><div className={s.mVal}>v1.0</div><div className={s.mSub}>Standard tier submitted</div></div>
              <div className={s.metric}><div className={s.mLabel}>Est. approval</div><div className="text-sm font-semibold text-gray-900 mt-0.5">2–3 days</div><div className={s.mSub}>All 4 stages</div></div>
            </div>

            {[
              { stage: 1, label: 'Stage 1 — Pre-sales review', status: 'active', parallel: false,
                approvers: [{ initials: 'PM', name: 'Pre-sales Manager', done: false }],
                note: 'Reviews quote completeness, rationale, and margin compliance before technical review.' },
              { stage: 2, label: 'Stage 2 — Technical review (parallel)', status: 'waiting', parallel: true,
                approvers: [{ initials: 'SD', name: 'Software Director', done: false }, { initials: 'ID', name: 'Infra Director', done: false }, { initials: 'SM', name: 'Support Manager', done: false }],
                note: 'All three review simultaneously. Stage 3 begins only when all three have approved.' },
              { stage: 3, label: 'Stage 3 — Business review (parallel)', status: 'waiting', parallel: true,
                approvers: [{ initials: 'SL', name: 'Sales Manager', done: false }, { initials: 'GM', name: 'General Manager', done: false }],
                note: 'Commercial and strategic review. Both must approve before CFO stage.' },
              { stage: 4, label: 'Stage 4 — Finance final approval', status: 'waiting', parallel: false,
                approvers: [{ initials: 'CF', name: 'CFO', done: false }],
                note: 'Final financial approval. Quote is locked and released to proposal generation upon CFO sign-off.' },
            ].map(stage => (
              <div key={stage.stage} className={s.card}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-gray-900">{stage.label}</span>
                  <span className={`${s.pill} ${stage.status === 'active' ? s.pillBlue : stage.status === 'done' ? s.pillGreen : s.pillGray}`}>
                    {stage.status === 'active' ? 'In review' : stage.status === 'done' ? 'Approved' : 'Waiting'}
                  </span>
                </div>
                <div className="text-xs text-gray-500 mb-3">{stage.note}</div>
                <div className="flex gap-3 flex-wrap">
                  {stage.approvers.map(a => (
                    <div key={a.initials} className="flex items-center gap-2 text-xs text-gray-600">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold ${stage.status === 'active' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'}`}>{a.initials}</div>
                      {a.name}
                    </div>
                  ))}
                </div>
              </div>
            ))}

            <div className="flex gap-2">
              <button className={s.btnSecond} onClick={() => setPhase('pricing')}>← Back to pricing</button>
              <button className={s.btnSecond} onClick={() => alert('Audit trail: all events logged with actor, timestamp, and before/after values.')}>View audit trail</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

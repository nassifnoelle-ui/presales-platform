import * as XLSX from 'xlsx'
import type { AIAnalysisResponse } from '@/types'
import { SCORING_CRITERIA } from './constants'

const CATEGORIES = [
  'FR-DOF', 'FR-TWR', 'FR-XP',
  'TR-ARCH', 'TR-IAM', 'TR-SEC', 'TR-INT', 'TR-PERF',
  'TR-UI', 'TR-ACC', 'TR-RESP', 'TR-BROW', 'TR-SRCH', 'TR-BOT',
  'GSRS', 'DEL',
]

const DARK    = '1F3864'
const ACCENT  = '4472C4'
const GREEN   = 'E2EFDA'
const YELLOW  = 'FFF2CC'
const WHITE   = 'FFFFFF'

function styleCell(ws: XLSX.WorkSheet, ref: string, style: object) {
  if (!ws[ref]) ws[ref] = { t: 's', v: '' }
  ws[ref].s = style
}

export function generateComplianceMatrix(
  analysis: AIAnalysisResponse,
  opportunityName: string,
  clientName: string
): ArrayBuffer {
  const wb = XLSX.utils.book_new()

  // ── Cover sheet ──────────────────────────────────────────────────────────────
  const coverData = [
    ['EMARATECH — BIDDER COMPLIANCE MATRIX'],
    [`Opportunity: ${opportunityName}`],
    [`Client: ${clientName}`],
    [`Generated: ${new Date().toLocaleDateString('en-AE')}`],
    [],
    ['Section', 'Description', 'Requirements count'],
    ...CATEGORIES.map(cat => [cat, getCategoryDescription(cat), getRequirementCount(cat)]),
  ]
  const coverWs = XLSX.utils.aoa_to_sheet(coverData)
  XLSX.utils.book_append_sheet(wb, coverWs, 'Cover')

  // ── Qualification scorecard sheet ────────────────────────────────────────────
  const scorecardData = [
    ['QUALIFICATION SCORECARD — AUTO-GENERATED FROM RFP ANALYSIS'],
    [],
    ['Total Weighted Score', `${analysis.scorecard.total_weighted_score}%`],
    ['Decision', analysis.scorecard.decision],
    ['Average Raw Score', `${analysis.scorecard.avg_raw_score}/5`],
    ['Low-scoring Criteria', analysis.scorecard.low_scoring_count],
    [],
    ['Category', 'Criterion', 'Weight (%)', 'AI Score (1–5)', 'Weighted Score (%)', 'Comment', 'Pre-sales Override'],
    ...analysis.scorecard.criteria.map(c => [
      c.category,
      c.criterion,
      c.weight,
      c.score,
      `${c.weighted_score.toFixed(2)}%`,
      c.comment,
      '',  // pre-sales can override AI score
    ]),
    [],
    ['', '', `100%`, '', `${analysis.scorecard.total_weighted_score.toFixed(2)}%`],
  ]
  const scorecardWs = XLSX.utils.aoa_to_sheet(scorecardData)
  XLSX.utils.book_append_sheet(wb, scorecardWs, 'Qualification Scorecard')

  // ── Requirements matrix sheets ───────────────────────────────────────────────
  const requirementSets = buildRequirementSets(analysis)

  for (const { sheetName, title, rows } of requirementSets) {
    const sheetData = [
      [title],
      [`${opportunityName} | ${clientName} | Generated ${new Date().toLocaleDateString('en-AE')}`],
      [],
      ['Req. ID', 'Requirement Summary', 'Compliance Status', 'Vendor Response / Notes', 'Evidence / Reference'],
      ...rows.map(r => [r.id, r.summary, '', '', '']),
    ]
    const ws = XLSX.utils.aoa_to_sheet(sheetData)

    // Column widths
    ws['!cols'] = [
      { wch: 14 }, { wch: 75 }, { wch: 22 }, { wch: 45 }, { wch: 30 },
    ]

    XLSX.utils.book_append_sheet(wb, ws, sheetName)
  }

  // ── Proposal sections sheet ───────────────────────────────────────────────────
  const proposalData = [
    ['AI-GENERATED PROPOSAL SECTIONS — REVIEW AND REFINE BEFORE SUBMISSION'],
    [],
    ...analysis.proposal_sections.flatMap(s => [
      [s.title.toUpperCase()],
      [s.draft],
      [],
    ]),
  ]
  const proposalWs = XLSX.utils.aoa_to_sheet(proposalData)
  XLSX.utils.book_append_sheet(wb, proposalWs, 'Proposal Sections')

  return XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
}

// ─── Requirement sets per category ────────────────────────────────────────────
function buildRequirementSets(analysis: AIAnalysisResponse) {
  return [
    {
      sheetName: 'FR-DOF',
      title: 'FR-DOF — DOF Website Functional Requirements',
      rows: [
        { id: 'FR-DOF-01', summary: 'CMS must allow content creation, editing, preview, scheduling, publishing, and archiving without developer intervention; bilingual with independent publishing control; full version history and audit trail.' },
        { id: 'FR-DOF-02', summary: 'Primary and secondary navigation fully configurable via CMS; full-site search with Arabic/English support and relevance ranking; breadcrumb navigation on all interior pages; automated XML sitemap.' },
        { id: 'FR-DOF-03', summary: 'Dedicated Services section with descriptions, eligibility criteria, required documents, fees, and processing times; clear call-to-action linking to transactional application; filterable by category, audience, and channel.' },
        { id: 'FR-DOF-04', summary: 'News and Announcements with rich-text articles, press releases, and media updates; Publications Library with structured document uploads and metadata tagging; RSS/Atom feed for news.' },
        { id: 'FR-DOF-05', summary: 'Open Data section listing datasets with full metadata; structured links for externally hosted datasets; maintainable by CMS editors without developer involvement.' },
        { id: 'FR-DOF-06', summary: 'Policies and Governance section with searchable, filterable access to regulations, policies, circulars, and governance documents; version management with archived superseded documents.' },
        { id: 'FR-DOF-07', summary: 'Dedicated Supplier Services section as unified entry point to Tawreed; clear service descriptions, eligibility guidance, required documentation, and prominent call-to-action via unified DOF domain.' },
        { id: 'FR-DOF-08', summary: 'All pages conform to WCAG 2.1 Level AA as baseline; full Arabic RTL rendering on all navigation, forms, content, and dynamic elements; persistent language-toggle on all pages with preference across sessions.' },
        { id: 'FR-DOF-08a', summary: 'Innovative accessibility layer exceeding WCAG AAA for People of Determination; screen-reader compatibility (NVDA, JAWS, VoiceOver); keyboard-only operability for all workflows; high-contrast and dyslexia-friendly modes; minimum 3 innovative features.' },
        { id: 'FR-DOF-09', summary: 'All pages load within 3 seconds on 4G mobile at 90th percentile; Core Web Vitals: LCP < 2.5s, CLS < 0.1, INP < 200ms; monthly uptime SLA of 99.5% or higher.' },
      ],
    },
    {
      sheetName: 'FR-XP',
      title: 'FR-XP — Cross-Platform Functional Requirements',
      rows: [
        { id: 'FR-XP-00', summary: 'Consistent, coherent, recognisably unified UI/UX across every page of both platforms; single DOF component library from UAE Government Design System; same structural anatomy and interaction patterns throughout.' },
        { id: 'FR-XP-01', summary: 'Identical header (logo, navigation, language toggle, UAEPASS link) and footer (quick links, contact, social media, legal) across both platforms from a single Umbraco source via API.' },
        { id: 'FR-XP-02', summary: 'UAEPASS is exclusive authentication mechanism for public users; no platform-specific username/password; verified identity attributes displayed in shared header; sign-in page reflects DOF visual identity.' },
        { id: 'FR-XP-03', summary: 'Authenticated user automatically recognised across both platforms in same browser session; navigating between platforms does not interrupt session or prompt login; single logout terminates session on both simultaneously.' },
        { id: 'FR-XP-04', summary: 'Site-wide search bar in shared header; results from combined index of both platforms; organised by category with counts; Advanced Search with date, category, language, keyword filters; Arabic NLU; autocomplete; no-results guidance.' },
        { id: 'FR-XP-05', summary: 'Persistent bilingual chatbot widget on all pages; automatic language detection; accurate responses on services, procurement, supplier registration, tenders, policies; contextual page awareness; escalation pathways; no PII stored.' },
        { id: 'FR-XP-06', summary: 'Unified analytics with cross-domain tracking; dashboard covering unique visitors, top pages, bounce rates, session durations, conversion rates, and search analysis.' },
        { id: 'FR-XP-07', summary: 'Fully functional experience across desktop, tablet, and smartphone; responsive grid with breakpoints at 375px, 768px, 1024px, 1440px; touch targets minimum 44×44 CSS pixels; tested on physical iOS and Android devices.' },
        { id: 'FR-XP-08', summary: 'Both platforms functional across Chrome, Firefox, Edge, Safari (macOS/iOS), and Samsung Internet at current and one-prior major versions; standards-compliant HTML5/CSS3/ES2020+; formal Browser Compatibility Test Report.' },
      ],
    },
    {
      sheetName: 'TR-Security',
      title: 'TR-SEC — Security & TR-IAM — Identity & Access Management',
      rows: [
        { id: 'TR-IAM-01', summary: 'UAEPASS integration via OAuth 2.0 / OIDC per UAEPASS developer specifications; authorisation flow documented; UAEPASS certification obtained before go-live.' },
        { id: 'TR-IAM-04', summary: 'Shared session management layer enabling SSO between Umbraco and Oracle APEX; mechanism documented with security rationale in Solution Architecture Document.' },
        { id: 'TR-IAM-05', summary: 'JWT token lifetimes per DOF security policy; token refresh, rotation, and revocation implemented; session fixation and CSRF protections validated before go-live.' },
        { id: 'TR-IAM-06', summary: 'Logout on either platform triggers global session termination clearing authentication state on both Umbraco and APEX sides within same browser session.' },
        { id: 'TR-SEC-01', summary: 'WAF deployed covering both platforms with OWASP Core Rule Set 3.x; custom rules for APEX-specific threats including SQL Injection via URL parameters and Insecure Direct Object References.' },
        { id: 'TR-SEC-02', summary: 'TLS 1.3 preferred (1.2 minimum); weak cipher suites disabled; SSL Labs rating A or better for all public-facing endpoints.' },
        { id: 'TR-SEC-03', summary: 'All HTTP responses include: Content-Security-Policy, HSTS (1-year min), X-Frame-Options, X-Content-Type-Options (nosniff), Referrer-Policy (strict-origin-when-cross-origin).' },
        { id: 'TR-SEC-04', summary: 'Both platforms assessed against current OWASP Top 10; all Critical and High severity findings remediated before go-live; remediation report provided to DOF.' },
        { id: 'TR-SEC-06', summary: 'All authentication events, administrative actions, and WAF alerts logged to centralised tamper-evident log store with minimum 12-month retention.' },
      ],
    },
    {
      sheetName: 'TR-Technical',
      title: 'TR-ARCH / TR-INT / TR-PERF — Technical Requirements',
      rows: [
        { id: 'TR-ARCH-01', summary: 'Reverse proxy deployed on Ajman Digital Government on-premise infrastructure routing all public Tawreed traffic through ajmandof.ae; path-based or subdomain-based routing; no cloud migration required.' },
        { id: 'TR-ARCH-02', summary: 'Oracle APEX/ORDS configured to accept connections exclusively from on-premise reverse proxy on internal network interfaces; all direct public internet connectivity to ORDS eliminated.' },
        { id: 'TR-ARCH-03', summary: 'End-to-end HTTPS using TLS 1.2 minimum enforced for all communication; HTTP requests permanently redirected to HTTPS at network perimeter.' },
        { id: 'TR-INT-01', summary: 'Existing Oracle APEX integration with Oracle Fusion Procurement remains fully operational; all endpoints validated before and after implementation; regression test report provided.' },
        { id: 'TR-INT-02', summary: 'Oracle ORDS configured with appropriate virtual host or path prefix settings to function correctly behind reverse proxy; all APEX-generated URLs resolve to DOF domain.' },
        { id: 'TR-PERF-01', summary: 'All public DOF Website pages achieve LCP < 2.5s, CLS < 0.1, INP < 200ms on simulated 4G mobile device.' },
        { id: 'TR-PERF-02', summary: 'Solution load-tested to support minimum 500 concurrent users on DOF Website and 200 concurrent authenticated suppliers on Tawreed without performance degradation.' },
        { id: 'TR-SRCH-01', summary: 'Search engine indexing content from both Umbraco and Oracle APEX into single unified index; supports Arabic morphological analysis (root-based or stem-based).' },
        { id: 'TR-BOT-01', summary: 'Chatbot powered by proven conversational AI platform with NLU in Arabic and English; AI engine named in technical proposal with UAE data residency/handling confirmation.' },
      ],
    },
    {
      sheetName: 'GSRS',
      title: 'GSRS — Global Star Rating System (Q138–Q161)',
      rows: [
        { id: 'Q138', summary: 'People of determination can interact with website/application effectively, getting same information and support as other users, via innovative method surpassing AAA-level guidelines; dedicated contact centre help desk; co-creation and UX lab feedback.' },
        { id: 'Q139', summary: 'Available in country official/unofficial languages and all six UN official languages (Arabic, Chinese, English, French, Russian, Spanish); automatic translation option for general content into any language.' },
        { id: 'Q140', summary: 'Compatible with all browsers without requiring specific versions, special plug-ins, or customisation to operate.' },
        { id: 'Q141', summary: 'Compatible with most commonly used smart tablets; all pages resized and reflowed to fit tablet screen displays.' },
        { id: 'Q143', summary: 'Interface is very simple and clear, giving users a positive first impression; clearly reflects channel purpose and services offered at first glance.' },
        { id: 'Q144', summary: 'Simple, distinguished, and creative design incorporating: UI colours and fonts; icons; high-quality imagery; high-quality video and visual effects; new design trends including infographics.' },
        { id: 'Q145', summary: 'Best-in-class homepage including >95% of key elements: logo, homepage link, search engine, About page, Services, contact info, advanced search, social media, language change, site policy, copyright, location, click-to-chat, open data, e-participation.' },
        { id: 'Q146', summary: 'Clearly visible link to entity priority and most commonly used services on homepage without further navigation.' },
        { id: 'Q147', summary: 'Prominently visible search on every page; keyword suggestion; updated FAQ; basic and advanced search; results classified by type; information obtainable within maximum of two clicks.' },
        { id: 'Q148', summary: 'Design automatically set based on detected persona; supports customisation of font size, colours, homepage design, content layout, personal messages, saved username, user profile, most-used services, proactive suggestions.' },
        { id: 'Q149', summary: 'Load time gives impression of being instantaneous; most pages load seamlessly; navigation is quick; upon reopening, application remembers last-browsed page and offers option to return.' },
        { id: 'Q150', summary: 'Best in class within sector; all links work efficiently; archive updated; most information is accurate, clear, complete, relevant, and includes direct event-related information.' },
        { id: 'Q151', summary: 'Zero spelling and grammatical errors; translated content consistent across all languages.' },
        { id: 'Q153', summary: 'Ability to assess service and send feedback instantly after service completion; corrective action taken immediately with customer notified; service level upgraded over time based on feedback.' },
        { id: 'Q154', summary: 'Feedback form directly integrated into entity CRM; easy to fill out; no user registration required; automatic responses enabled through chatbot.' },
        { id: 'Q155', summary: 'Services completable including: secure application; digital document submission; identity authentication; digital process tracking; digital payment; full digital service delivery; shared procedures across related services.' },
        { id: 'Q156', summary: 'Customer full personal information used when applying for services; all necessary fields automatically filled; customer reminded of other related services.' },
        { id: 'Q157', summary: 'Smooth, simple, seamless payment; customers can pay for multiple services in single transaction using any credit card, digital wallets, or contactless payment.' },
        { id: 'Q158', summary: 'Automatically notified via email or SMS at all key stages (opt-out available); suggestions regarding service; information on related services; automatic advance notification of renewal dates.' },
        { id: 'Q159', summary: 'Support provided 24/7 through: telephone, email, instant chat, social media, AI chatbot, SMS and email subscription, and video tutorials.' },
        { id: 'Q160', summary: '81–100% of priority services available in complete end-to-end digital manner.' },
        { id: 'Q161', summary: 'Customers can change basic information by themselves without instructions; changes to one database automatically flow through to all related databases.' },
      ],
    },
  ]
}

function getCategoryDescription(cat: string): string {
  const desc: Record<string, string> = {
    'FR-DOF':   'DOF Website Functional Requirements',
    'FR-TWR':   'Tawreed Portal Functional Requirements',
    'FR-XP':    'Cross-Platform Functional Requirements',
    'TR-ARCH':  'Architecture Requirements',
    'TR-IAM':   'Identity & Access Management',
    'TR-SEC':   'Security Requirements',
    'TR-INT':   'Integration Requirements',
    'TR-PERF':  'Performance Requirements',
    'TR-UI':    'UI/UX Consistency Requirements',
    'TR-ACC':   'Accessibility / People of Determination',
    'TR-RESP':  'Mobile Responsiveness Requirements',
    'TR-BROW':  'Browser Compatibility Requirements',
    'TR-SRCH':  'Search Requirements',
    'TR-BOT':   'Chatbot Requirements',
    'GSRS':     'Global Star Rating System (Q138–Q161)',
    'DEL':      'Deliverables Confirmation',
  }
  return desc[cat] || cat
}

function getRequirementCount(cat: string): number {
  const counts: Record<string, number> = {
    'FR-DOF': 10, 'FR-TWR': 4, 'FR-XP': 9, 'TR-ARCH': 6,
    'TR-IAM': 7, 'TR-SEC': 7, 'TR-INT': 4, 'TR-PERF': 4,
    'TR-UI': 7, 'TR-ACC': 12, 'TR-RESP': 7, 'TR-BROW': 7,
    'TR-SRCH': 6, 'TR-BOT': 8, 'GSRS': 21, 'DEL': 20,
  }
  return counts[cat] || 0
}

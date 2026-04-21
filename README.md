# Emaratech Pre-sales AI Agent

Governed pricing and pre-sales intelligence platform. Full end-to-end workflow: Discovery → Qualification → Architecture → Cost inputs → Pricing → Approval.

## Stack

- **Next.js 14** — full-stack React framework (frontend + API routes in one codebase)
- **Claude API (Sonnet)** — AI analysis, qualification scoring, proposal drafting
- **Supabase** — PostgreSQL database + auth + real-time (Phase 2)
- **Tailwind CSS** — styling
- **Vercel** — deployment (one-click)

## Quick start (5 minutes)

### 1. Install dependencies
```bash
cd presales-platform
npm install
```

### 2. Set up environment variables
```bash
cp .env.local.template .env.local
# Edit .env.local and add your Anthropic API key
# Get key from: https://console.anthropic.com/
```

### 3. Run locally
```bash
npm run dev
# Open http://localhost:3000
```

### 4. Deploy to Vercel (optional)
```bash
npx vercel
# Set ANTHROPIC_API_KEY in Vercel dashboard → Settings → Environment Variables
```

## File structure

```
presales-platform/
├── app/
│   ├── page.tsx              ← Main platform UI (all 6 phases)
│   ├── layout.tsx            ← Next.js layout
│   ├── globals.css           ← Tailwind styles
│   └── api/
│       ├── analyse/route.ts  ← RFP analysis endpoint (calls Claude API)
│       └── quote/route.ts    ← Pricing engine endpoint (governance enforced)
├── lib/
│   ├── ai-agent.ts           ← Claude API prompts (analyseRFP, refineSection, etc.)
│   ├── pricing-engine.ts     ← Cost engine + pricing + margin governance
│   ├── matrix-export.ts      ← Compliance matrix Excel generation
│   └── constants.ts          ← Scoring model, margin rules, team definitions
├── types/
│   └── index.ts              ← Full TypeScript type system
└── .env.local.template       ← Environment variables template
```

## Phase-by-phase feature map

| Phase | What happens | AI involved |
|-------|-------------|-------------|
| 1 · Discovery | Paste RFP → AI extracts requirements, risks, eval criteria | ✓ Claude analyseRFP() |
| 2 · Qualification | 24-criterion scoring model, category averages, stage gate 1 | ✓ AI scores, human overrides |
| 3 · Architecture | Tech stack, hosting, cyber routing, team dispatch | ✓ AI pre-fills from RFP |
| 4 · Cost inputs | 6 teams submit costs (or mark submitted); dual-track cyber | ✗ Human inputs |
| 5 · Pricing | Margin sliders, risk loading, 3 quote tiers, benchmarking | ✓ Pricing engine |
| 6 · Approval | 4-stage sequential workflow with parallel approvers | ✗ Human approvals |

## Governance rules enforced at API layer

See `lib/constants.ts` and `lib/pricing-engine.ts`:

1. **Margin floor (20%)** — hard block, CFO override required below floor
2. **Cost engine only runs when all 6 inputs confirmed** — no partial runs
3. **Rate cards** — only CFO-approved version used (add Supabase to enforce)
4. **Estimation tables** — joint approval required (PS Manager + Solution Architect)
5. **Audit trail** — every event logged with actor + timestamp (add Supabase)

## Adding Supabase (Phase 2)

```bash
npm install @supabase/supabase-js
```

Add to `.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=your-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

Database tables needed (in priority order):
1. `opportunities` — core deal record
2. `qualifications` — scorecard per opportunity
3. `architectures` — architecture definition per opportunity
4. `team_inputs` — cost inputs per team per opportunity
5. `pricing_outputs` — versioned pricing engine results
6. `approvals` — approval workflow state
7. `rate_cards` — versioned rate cards with approval status
8. `estimation_tables` — versioned estimation tables with joint approval
9. `audit_log` — append-only event log

## Next modules to build

- [ ] Proposal generation engine (template-driven, clause library, controlled editing)
- [ ] Admin governance layer UI (rate cards, estimation tables, permissions)
- [ ] Supabase persistence (all phases currently in-memory)
- [ ] User auth + role-based access control
- [ ] HubSpot CRM sync (deal stage mirroring)
- [ ] Compliance matrix export from any RFP (lib/matrix-export.ts is ready)

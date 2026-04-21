import { NextRequest, NextResponse } from 'next/server'
import { analyseRFP } from '@/lib/ai-agent'

export async function POST(req: NextRequest) {
  try {
    const { rfp_text, client, ref, sector, estimated_value, deadline } = await req.json()

    if (!rfp_text || rfp_text.trim().length < 50) {
      return NextResponse.json({ error: 'RFP text too short — minimum 50 characters required.' }, { status: 400 })
    }

    const analysis = await analyseRFP(rfp_text, {
      client:          client || 'Unknown client',
      ref:             ref    || 'Unknown ref',
      sector:          sector || 'Unknown sector',
      estimated_value: estimated_value || 'TBD',
      deadline:        deadline || 'TBD',
    })

    return NextResponse.json({ success: true, analysis })
  } catch (err: any) {
    console.error('[analyse]', err)
    return NextResponse.json({ error: err.message || 'Analysis failed' }, { status: 500 })
  }
}

import { NextResponse } from 'next/server';
import { evaluateWave2Reinforcement } from '@/lib/indexing-engine';
import { getSiteUrlFromRequest } from '@/lib/site-url';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const result = await evaluateWave2Reinforcement(id, getSiteUrlFromRequest(request));
    return NextResponse.json(result);
  } catch (error) {
    console.error('POST /api/campaigns/[id]/wave2 error:', error);
    return NextResponse.json(
      { error: 'Failed to run Wave 2 reinforcement check' },
      { status: 500 }
    );
  }
}

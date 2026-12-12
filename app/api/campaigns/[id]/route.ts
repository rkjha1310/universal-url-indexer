import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { classifyUrl, fetchUrlMetadata } from '@/lib/url-utils';
import { dispatchIndexingWave } from '@/lib/indexing-engine';
import { getSiteUrlFromRequest } from '@/lib/site-url';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const campaign = await prisma.campaign.findUnique({
    where: { id },
    include: {
      links: { include: { indexedUrl: true } },
      pingLogs: { orderBy: { createdAt: 'desc' }, take: 30 },
    },
  });

  if (!campaign) {
    return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
  }

  return NextResponse.json({ campaign });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();

    // Add a new Tier-2 (e.g., pasted public Google Sheet URL) or Tier-1/Target URL and index immediately
    if (typeof body.addUrl === 'string' && body.addUrl.trim()) {
      const url = body.addUrl.trim();
      const tier = ['TARGET', 'TIER1', 'TIER2'].includes(body.tier)
        ? body.tier
        : 'TIER2';
      const { platform, urlType } = classifyUrl(url);
      const meta = await fetchUrlMetadata(url);

      const urlRecord = await prisma.indexedUrl.upsert({
        where: { url },
        update: { platform, urlType, title: meta.title, description: meta.description },
        create: {
          url,
          platform,
          urlType,
          title: meta.title,
          description: meta.description,
          status: 'QUEUED',
          inSitemap: true,
          inRss: true,
        },
      });

      await prisma.campaignLink.upsert({
        where: {
          campaignId_indexedUrlId_tier: {
            campaignId: id,
            indexedUrlId: urlRecord.id,
            tier,
          },
        },
        update: { notes: body.notes || undefined },
        create: {
          campaignId: id,
          indexedUrlId: urlRecord.id,
          tier,
          notes: body.notes || `Added to ${tier}`,
        },
      });

      const dispatch = await dispatchIndexingWave({
        urlIds: [urlRecord.id],
        campaignId: id,
        wave: 'WAVE_1',
        siteUrl: getSiteUrlFromRequest(request),
      });

      return NextResponse.json({ added: urlRecord, dispatch });
    }

    return NextResponse.json({ error: 'No valid update action provided' }, { status: 400 });
  } catch (error) {
    console.error('PATCH /api/campaigns/[id] error:', error);
    return NextResponse.json({ error: 'Failed to update campaign' }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.campaign.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error('DELETE /api/campaigns/[id] error:', error);
    return NextResponse.json({ error: 'Failed to delete campaign' }, { status: 500 });
  }
}

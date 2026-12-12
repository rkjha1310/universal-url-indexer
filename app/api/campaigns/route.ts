import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { classifyUrl, fetchUrlMetadata, parseUrlLines, slugify } from '@/lib/url-utils';
import { dispatchIndexingWave } from '@/lib/indexing-engine';
import { getSiteUrlFromRequest } from '@/lib/site-url';

function buildCampaignMetrics(
  links: Array<{
    tier: string;
    indexedUrl: { status: string; platform: string };
  }>
) {
  const byTier = (tier: string) => {
    const items = links.filter((l) => l.tier === tier);
    const total = items.length;
    const indexed = items.filter((l) => l.indexedUrl.status === 'INDEXED').length;
    const crawled = items.filter((l) => l.indexedUrl.status === 'CRAWLED').length;
    const pinged = items.filter((l) => l.indexedUrl.status === 'PINGED').length;
    const indexedPct = total > 0 ? Math.round((indexed / total) * 100) : 0;
    return { total, indexed, crawled, pinged, indexedPct };
  };

  const platformBreakdown = new Map<
    string,
    { platform: string; total: number; indexed: number; crawled: number }
  >();
  for (const link of links) {
    const p = link.indexedUrl.platform;
    const entry = platformBreakdown.get(p) ?? {
      platform: p,
      total: 0,
      indexed: 0,
      crawled: 0,
    };
    entry.total += 1;
    if (link.indexedUrl.status === 'INDEXED') entry.indexed += 1;
    if (link.indexedUrl.status === 'CRAWLED') entry.crawled += 1;
    platformBreakdown.set(p, entry);
  }

  return {
    targetStats: byTier('TARGET'),
    tier1Stats: byTier('TIER1'),
    tier2Stats: byTier('TIER2'),
    platformVelocity: Array.from(platformBreakdown.values())
      .map((p) => ({
        ...p,
        indexRate: p.total > 0 ? Math.round((p.indexed / p.total) * 100) : 0,
      }))
      .sort((a, b) => b.indexRate - a.indexRate || b.total - a.total),
  };
}

export async function GET() {
  const campaigns = await prisma.campaign.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      links: {
        include: { indexedUrl: true },
        orderBy: { createdAt: 'asc' },
      },
      pingLogs: {
        orderBy: { createdAt: 'desc' },
        take: 15,
      },
    },
  });

  const enriched = campaigns.map((c) => ({
    ...c,
    metrics: buildCampaignMetrics(c.links),
  }));

  return NextResponse.json({ campaigns: enriched });
}

export async function POST(request: Request) {
  try {
    const origin = getSiteUrlFromRequest(request);
    const body = await request.json();
    const name = typeof body.name === 'string' ? body.name.trim() : '';

    if (!name) {
      return NextResponse.json(
        { error: 'Campaign name is required.' },
        { status: 400 }
      );
    }

    const baseSlug = slugify(typeof body.slug === 'string' && body.slug.trim() ? body.slug : name);
    const existingSlug = await prisma.campaign.findUnique({ where: { slug: baseSlug } });
    const slug = existingSlug ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const targetUrls = parseUrlLines(
      Array.isArray(body.targetUrls) ? body.targetUrls.join('\n') : String(body.targetUrls || '')
    );
    const tier1Urls = parseUrlLines(
      Array.isArray(body.tier1Urls) ? body.tier1Urls.join('\n') : String(body.tier1Urls || '')
    );
    const tier2Urls = parseUrlLines(
      Array.isArray(body.tier2Urls) ? body.tier2Urls.join('\n') : String(body.tier2Urls || '')
    );

    if (targetUrls.length === 0 && tier1Urls.length === 0) {
      return NextResponse.json(
        { error: 'Provide at least one Target URL or Tier-1 URL.' },
        { status: 400 }
      );
    }

    const generateStackHub = body.generateStackHub !== false;
    const now = new Date();
    const wave2ScheduledAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const campaign = await prisma.campaign.create({
      data: {
        name,
        slug,
        description:
          typeof body.description === 'string' && body.description.trim()
            ? body.description.trim()
            : `3-tier Link Stack & Parasite SEO campaign for ${name}`,
        generateStackHub,
        wave1Status: 'SENT',
        wave1SentAt: now,
        wave2Status: 'SCHEDULED',
        wave2ScheduledAt,
      },
    });

    const wave1UrlIds: string[] = [];

    const attachUrls = async (
      urls: string[],
      tier: 'TARGET' | 'TIER1' | 'TIER2',
      includeInWave1: boolean
    ) => {
      for (const url of urls) {
        const { platform, urlType } = classifyUrl(url);
        const meta = await fetchUrlMetadata(url);

        const urlRecord = await prisma.indexedUrl.upsert({
          where: { url },
          update: {
            platform,
            urlType,
            title: meta.title,
            description: meta.description,
          },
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
              campaignId: campaign.id,
              indexedUrlId: urlRecord.id,
              tier,
            },
          },
          update: {},
          create: {
            campaignId: campaign.id,
            indexedUrlId: urlRecord.id,
            tier,
          },
        });

        if (includeInWave1) {
          wave1UrlIds.push(urlRecord.id);
        }
      }
    };

    await attachUrls(targetUrls, 'TARGET', false);
    await attachUrls(tier1Urls, 'TIER1', true);
    await attachUrls(tier2Urls, 'TIER2', true);

    // Auto-generate Tier-2 Stack Hub URL if enabled
    if (generateStackHub) {
      const hubUrl = `${origin}/stack/${slug}`;
      const hubRecord = await prisma.indexedUrl.upsert({
        where: { url: hubUrl },
        update: {
          title: `${name} — Tier-2 Schema Link Stack Hub`,
          description: `Crawl-optimized ItemList & Article JSON-LD hub aggregating ${tier1Urls.length} Tier-1 links.`,
        },
        create: {
          url: hubUrl,
          platform: 'Stack Hub',
          urlType: 'STACK_HUB',
          title: `${name} — Tier-2 Schema Link Stack Hub`,
          description: `Crawl-optimized ItemList & Article JSON-LD hub aggregating ${tier1Urls.length} Tier-1 links.`,
          status: 'QUEUED',
          inSitemap: true,
          inRss: true,
        },
      });

      await prisma.campaignLink.create({
        data: {
          campaignId: campaign.id,
          indexedUrlId: hubRecord.id,
          tier: 'TIER2',
          notes: 'Auto-generated /stack/[slug] hub',
        },
      });

      wave1UrlIds.push(hubRecord.id);
    }

    // Synchronized Wave 1 Dispatch: Tier-1 + Tier-2 Google Sheet/Doc + Stack Hub
    const wave1Dispatch = await dispatchIndexingWave({
      urlIds: Array.from(new Set(wave1UrlIds)),
      campaignId: campaign.id,
      wave: 'WAVE_1',
      siteUrl: origin,
    });

    const fullCampaign = await prisma.campaign.findUnique({
      where: { id: campaign.id },
      include: {
        links: { include: { indexedUrl: true } },
        pingLogs: { orderBy: { createdAt: 'desc' } },
      },
    });

    return NextResponse.json(
      {
        campaign: fullCampaign
          ? { ...fullCampaign, metrics: buildCampaignMetrics(fullCampaign.links) }
          : null,
        wave1Dispatch,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/campaigns error:', error);
    return NextResponse.json(
      { error: 'Failed to create Link Stack campaign' },
      { status: 500 }
    );
  }
}

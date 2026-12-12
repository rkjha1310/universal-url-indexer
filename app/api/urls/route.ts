import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { classifyUrl, fetchUrlMetadata, parseUrlLines } from '@/lib/url-utils';
import { dispatchIndexingWave } from '@/lib/indexing-engine';
import { getSiteUrlFromRequest } from '@/lib/site-url';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');
  const platform = searchParams.get('platform');
  const search = searchParams.get('search');

  const where: Record<string, unknown> = {};
  if (status && status !== 'ALL') where.status = status;
  if (platform && platform !== 'ALL') where.platform = platform;
  if (search) {
    where.OR = [
      { url: { contains: search } },
      { title: { contains: search } },
      { platform: { contains: search } },
    ];
  }

  const [urls, allUrls, recentLogs] = await Promise.all([
    prisma.indexedUrl.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      include: {
        campaignLinks: {
          include: {
            campaign: { select: { id: true, name: true, slug: true } },
          },
        },
      },
    }),
    prisma.indexedUrl.findMany({
      select: { status: true, platform: true, urlType: true },
    }),
    prisma.pingLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 25,
      include: {
        indexedUrl: { select: { url: true, platform: true } },
        campaign: { select: { name: true, slug: true } },
      },
    }),
  ]);

  // Platform indexation velocity summary
  const platformMap = new Map<
    string,
    { platform: string; total: number; indexed: number; crawled: number; pinged: number }
  >();

  for (const item of allUrls) {
    const entry = platformMap.get(item.platform) ?? {
      platform: item.platform,
      total: 0,
      indexed: 0,
      crawled: 0,
      pinged: 0,
    };
    entry.total += 1;
    if (item.status === 'INDEXED') entry.indexed += 1;
    else if (item.status === 'CRAWLED') entry.crawled += 1;
    else if (item.status === 'PINGED') entry.pinged += 1;
    platformMap.set(item.platform, entry);
  }

  const platformStats = Array.from(platformMap.values())
    .map((p) => ({
      ...p,
      indexRate: p.total > 0 ? Math.round((p.indexed / p.total) * 100) : 0,
    }))
    .sort((a, b) => b.indexRate - a.indexRate || b.total - a.total);

  return NextResponse.json({
    urls,
    recentLogs,
    summary: {
      total: allUrls.length,
      indexed: allUrls.filter((u) => u.status === 'INDEXED').length,
      crawled: allUrls.filter((u) => u.status === 'CRAWLED').length,
      pinged: allUrls.filter((u) => u.status === 'PINGED').length,
      queued: allUrls.filter((u) => u.status === 'QUEUED').length,
    },
    platformStats,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawInput: string =
      typeof body.rawText === 'string'
        ? body.rawText
        : Array.isArray(body.urls)
        ? body.urls.join('\n')
        : typeof body.url === 'string'
        ? body.url
        : '';

    const parsedUrls = parseUrlLines(rawInput);
    if (parsedUrls.length === 0) {
      return NextResponse.json(
        { error: 'Please provide at least one valid http:// or https:// URL.' },
        { status: 400 }
      );
    }

    const upsertedIds: string[] = [];
    const results = [];

    for (const url of parsedUrls) {
      const { platform, urlType } = classifyUrl(url);
      const meta = await fetchUrlMetadata(url);

      const record = await prisma.indexedUrl.upsert({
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
      upsertedIds.push(record.id);
      results.push(record);
    }

    const dispatch = await dispatchIndexingWave({
      urlIds: upsertedIds,
      wave: 'SINGLE',
      siteUrl: getSiteUrlFromRequest(request),
    });

    return NextResponse.json(
      {
        submittedCount: results.length,
        urls: results,
        dispatch,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/urls error:', error);
    return NextResponse.json({ error: 'Failed to submit URLs' }, { status: 500 });
  }
}

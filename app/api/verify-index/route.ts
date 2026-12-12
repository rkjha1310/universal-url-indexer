import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getConfigValue } from '@/lib/settings';

function normalizeUrlForCompare(raw: string): string {
  try {
    const u = new URL(raw);
    return `${u.hostname.replace(/^www\./, '').toLowerCase()}${u.pathname.replace(/\/+$/, '')}${u.search}`;
  } catch {
    return raw.trim().toLowerCase().replace(/\/+$/, '');
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const urlId = typeof body.urlId === 'string' ? body.urlId : null;
    let targetUrl = typeof body.url === 'string' ? body.url.trim() : '';

    if (urlId && !targetUrl) {
      const record = await prisma.indexedUrl.findUnique({ where: { id: urlId } });
      if (!record) {
        return NextResponse.json({ error: 'URL not found' }, { status: 404 });
      }
      targetUrl = record.url;
    }

    if (!targetUrl) {
      return NextResponse.json({ error: 'Provide urlId or url' }, { status: 400 });
    }

    const serperKey = await getConfigValue('SERPER_API_KEY');
    if (!serperKey) {
      if (urlId) {
        await prisma.pingLog.create({
          data: {
            indexedUrlId: urlId,
            channel: 'SERP_VERIFY',
            wave: 'SINGLE',
            status: 'NO_KEY_CONFIGURED',
            message: 'SERPER_API_KEY not configured (set in .env or Settings)',
          },
        });
      }
      return NextResponse.json({
        indexed: false,
        status: 'NO_KEY_CONFIGURED',
        message: 'SERPER_API_KEY not configured. Add it in .env or Settings to run live Google SERP checks.',
      });
    }

    const runSerperQuery = async (q: string) => {
      const res = await fetch('https://google.serper.dev/search', {
        method: 'POST',
        headers: {
          'X-API-KEY': serperKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ q, num: 5 }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`Serper HTTP ${res.status}: ${errText || res.statusText}`);
      }
      return res.json() as Promise<{ organic?: Array<{ link?: string; title?: string }> }>;
    };

    const normalizedTarget = normalizeUrlForCompare(targetUrl);
    let data = await runSerperQuery(`site:${targetUrl}`);
    let organic = data.organic || [];

    if (organic.length === 0) {
      data = await runSerperQuery(`"${targetUrl}"`);
      organic = data.organic || [];
    }

    const matched = organic.some(
      (item) => item.link && normalizeUrlForCompare(item.link) === normalizedTarget
    );

    if (matched) {
      if (urlId) {
        await prisma.indexedUrl.update({
          where: { id: urlId },
          data: { status: 'INDEXED', indexedAt: new Date() },
        });
        await prisma.pingLog.create({
          data: {
            indexedUrlId: urlId,
            channel: 'SERP_VERIFY',
            wave: 'SINGLE',
            status: 'SUCCESS',
            statusCode: 200,
            message: `Live Google SERP confirmed ${targetUrl} is INDEXED`,
          },
        });
      }
      return NextResponse.json({
        indexed: true,
        status: 'INDEXED',
        message: `Confirmed in Google SERP! Status updated to INDEXED.`,
      });
    }

    if (urlId) {
      await prisma.pingLog.create({
        data: {
          indexedUrlId: urlId,
          channel: 'SERP_VERIFY',
          wave: 'SINGLE',
          status: 'NOT_INDEXED_YET',
          statusCode: 200,
          message: `Live Google SERP check: ${targetUrl} not found in index yet`,
        },
      });
    }

    return NextResponse.json({
      indexed: false,
      status: 'NOT_INDEXED_YET',
      message: `Not found in Google SERP yet for "${targetUrl}".`,
    });
  } catch (error) {
    console.error('POST /api/verify-index error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'SERP verification failed' },
      { status: 500 }
    );
  }
}

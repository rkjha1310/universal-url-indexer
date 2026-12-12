import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const pathname = typeof body.pathname === 'string' ? body.pathname : '';
    const botName = typeof body.botName === 'string' ? body.botName : 'SearchBot';

    if (!pathname) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    if (pathname.startsWith('/stack/')) {
      const slug = pathname.replace(/^\/stack\//, '').split('/')[0];
      const campaign = await prisma.campaign.findUnique({
        where: { slug },
        include: {
          links: {
            include: { indexedUrl: true },
          },
        },
      });

      if (campaign) {
        const crawlableIds = campaign.links
          .filter((l) => l.indexedUrl.status === 'QUEUED' || l.indexedUrl.status === 'PINGED')
          .map((l) => l.indexedUrlId);

        if (crawlableIds.length > 0) {
          await prisma.indexedUrl.updateMany({
            where: { id: { in: crawlableIds } },
            data: { status: 'CRAWLED' },
          });
        }

        await prisma.pingLog.create({
          data: {
            campaignId: campaign.id,
            channel: 'BOT_CRAWL_DETECTED',
            wave: 'SINGLE',
            status: 'SUCCESS',
            statusCode: 200,
            message: `${botName} crawled /stack/${slug} (${crawlableIds.length} URL(s) updated to CRAWLED)`,
          },
        });

        return NextResponse.json({ ok: true, slug, updatedCount: crawlableIds.length });
      }
    }

    if (pathname.startsWith('/feed/')) {
      await prisma.pingLog.create({
        data: {
          channel: 'BOT_CRAWL_DETECTED',
          wave: 'SINGLE',
          status: 'SUCCESS',
          statusCode: 200,
          message: `${botName} crawled feeder ${pathname}`,
        },
      });
      return NextResponse.json({ ok: true, feed: pathname });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('POST /api/internal/bot-crawl error:', error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

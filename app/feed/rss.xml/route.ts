import { prisma } from '@/lib/prisma';
import { getSiteUrlFromRequest } from '@/lib/site-url';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET(request: Request) {
  const origin = getSiteUrlFromRequest(request);
  const urls = await prisma.indexedUrl.findMany({
    where: { inRss: true },
    orderBy: { updatedAt: 'desc' },
    take: 250,
  });

  const items = urls
    .map((u) => {
      const resolvedUrl =
        u.urlType === 'STACK_HUB'
          ? u.url.replace(/^https?:\/\/localhost:\d+/i, origin)
          : u.url;
      const title = escapeXml(u.title || `${u.platform} — ${resolvedUrl}`);
      const desc = escapeXml(
        u.description || `Discovery feed entry for ${u.platform} (${u.urlType})`
      );
      const link = escapeXml(resolvedUrl);
      return `    <item>
      <title>${title}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <category>${escapeXml(u.platform)}</category>
      <pubDate>${u.updatedAt.toUTCString()}</pubDate>
      <description>${desc}</description>
    </item>`;
    })
    .join('\n');

  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Universal URL &amp; Link Stack Discovery Feeder</title>
    <link>${escapeXml(origin)}</link>
    <atom:link href="${escapeXml(origin)}/feed/rss.xml" rel="self" type="application/rss+xml" />
    <description>Real-time RSS discovery feed for Tier-1 social/parasite posts, Tier-2 link stacks, PDFs, and websites.</description>
    <language>en-us</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>`;

  return new Response(rss, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}

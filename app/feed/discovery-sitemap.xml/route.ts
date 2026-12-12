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
    where: { inSitemap: true },
    orderBy: { updatedAt: 'desc' },
    take: 5000,
  });

  const urlNodes = urls
    .map((u) => {
      const resolvedUrl =
        u.urlType === 'STACK_HUB'
          ? u.url.replace(/^https?:\/\/localhost:\d+/i, origin)
          : u.url;
      const priority =
        u.urlType === 'STACK_HUB'
          ? '0.9'
          : u.urlType === 'GOOGLE_STACK'
          ? '0.8'
          : '0.7';
      return `  <url>
    <loc>${escapeXml(resolvedUrl)}</loc>
    <lastmod>${u.updatedAt.toISOString()}</lastmod>
    <changefreq>daily</changefreq>
    <priority>${priority}</priority>
  </url>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlNodes}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}

import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import { CopySheetButton } from '@/components/CopySheetButton';
import { ArrowLeft, ExternalLink, Layers, Rss, FileCode2, ShieldCheck } from 'lucide-react';

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const campaign = await prisma.campaign.findUnique({ where: { slug } });
  if (!campaign) {
    return { title: 'Link Stack Not Found' };
  }
  return {
    title: `${campaign.name} — Tier-2 Link Stack Hub`,
    description:
      campaign.description ||
      `Crawl-optimized Tier-2 resource hub and Schema.org ItemList for ${campaign.name}.`,
  };
}

export default async function StackHubPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const campaign = await prisma.campaign.findUnique({
    where: { slug },
    include: {
      links: {
        include: { indexedUrl: true },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  if (!campaign) {
    notFound();
  }

  const targetLinks = campaign.links.filter((l) => l.tier === 'TARGET');
  const tier1Links = campaign.links.filter((l) => l.tier === 'TIER1');
  const tier2Links = campaign.links.filter(
    (l) => l.tier === 'TIER2' && l.indexedUrl.urlType !== 'STACK_HUB'
  );

  const allAggregatedLinks = [...targetLinks, ...tier1Links];

  // Structured ItemList + Article Schema.org JSON-LD markup
  const itemListSchema = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `${campaign.name} — Resource & Parasite SEO Link Stack`,
    description:
      campaign.description ||
      `Structured Tier-2 aggregator hub for ${campaign.name}`,
    numberOfItems: allAggregatedLinks.length,
    itemListElement: allAggregatedLinks.map((link, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: link.indexedUrl.title || link.indexedUrl.platform,
      url: link.indexedUrl.url,
      description: link.indexedUrl.description || undefined,
    })),
  };

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: campaign.name,
    description:
      campaign.description ||
      `Curated multi-platform reference index for ${campaign.name}`,
    datePublished: campaign.createdAt.toISOString(),
    dateModified: campaign.updatedAt.toISOString(),
    about: targetLinks.map((t) => ({
      '@type': 'WebPage',
      name: t.indexedUrl.title || t.indexedUrl.url,
      url: t.indexedUrl.url,
    })),
    citation: tier1Links.map((t) => t.indexedUrl.url),
  };

  const sheetRows = campaign.links.map((l) => ({
    tier: l.tier,
    platform: l.indexedUrl.platform,
    title: l.indexedUrl.title || l.indexedUrl.url,
    url: l.indexedUrl.url,
    description: l.indexedUrl.description || '',
    status: l.indexedUrl.status,
  }));

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      INDEXED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      CRAWLED: 'bg-sky-100 text-sky-800 border-sky-200',
      PINGED: 'bg-amber-100 text-amber-800 border-amber-200',
      QUEUED: 'bg-slate-100 text-slate-700 border-slate-200',
      FAILED: 'bg-rose-100 text-rose-800 border-rose-200',
    };
    return map[status] || map.QUEUED;
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
      />

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Indexer Console
            </Link>
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
              <Layers className="h-3.5 w-3.5" />
              Tier-2 Schema Link Hub
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CopySheetButton rows={sheetRows} mode="tsv" />
            <a
              href="/feed/discovery-sitemap.xml"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileCode2 className="h-3.5 w-3.5 text-indigo-600" />
              Discovery Sitemap
            </a>
            <a
              href="/feed/rss.xml"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Rss className="h-3.5 w-3.5 text-amber-600" />
              RSS Feeder
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-6 py-8">
        <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600">
                <ShieldCheck className="h-4 w-4" />
                ItemList + Article JSON-LD Enabled
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {campaign.name}
              </h1>
              {campaign.description && (
                <p className="max-w-3xl text-sm leading-relaxed text-slate-600">
                  {campaign.description}
                </p>
              )}
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-right">
              <div className="text-xs font-medium text-slate-500">Hub Slug</div>
              <div className="font-mono text-xs font-semibold text-slate-800">
                /stack/{campaign.slug}
              </div>
            </div>
          </div>

          {/* Target / Money URLs */}
          <section className="mt-8">
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-500">
              Primary Target / Money Resources ({targetLinks.length})
            </h2>
            <div className="grid gap-3 md:grid-cols-2">
              {targetLinks.map((link) => (
                <div
                  key={link.id}
                  className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4"
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-800">
                      {link.indexedUrl.platform}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusBadge(
                        link.indexedUrl.status
                      )}`}
                    >
                      {link.indexedUrl.status}
                    </span>
                  </div>
                  <a
                    href={link.indexedUrl.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex items-center gap-1.5 text-sm font-bold text-indigo-900 hover:underline"
                  >
                    {link.indexedUrl.title || link.indexedUrl.url}
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60 group-hover:opacity-100" />
                  </a>
                  <p className="mt-1 text-xs text-slate-600">
                    {link.indexedUrl.description}
                  </p>
                  <div className="mt-2 truncate font-mono text-[11px] text-slate-500">
                    {link.indexedUrl.url}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Tier-1 Structured Table (Google Sheet Equivalent) */}
          <section className="mt-8">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Tier-1 Parasite &amp; Social Citation Directory ({tier1Links.length})
              </h2>
              <span className="text-xs text-slate-500">
                Google Sheet / Table Equivalent
              </span>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-slate-100 text-xs font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Platform</th>
                    <th className="px-4 py-3">Title &amp; Contextual Summary</th>
                    <th className="px-4 py-3">URL</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {tier1Links.map((link, idx) => (
                    <tr key={link.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-block whitespace-nowrap rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800">
                          {link.indexedUrl.platform}
                        </span>
                      </td>
                      <td className="max-w-md px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {link.indexedUrl.title || link.indexedUrl.platform}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-600">
                          {link.indexedUrl.description}
                        </p>
                      </td>
                      <td className="max-w-xs px-4 py-3">
                        <a
                          href={link.indexedUrl.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 break-all font-mono text-xs text-indigo-700 hover:underline"
                        >
                          {link.indexedUrl.url}
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusBadge(
                            link.indexedUrl.status
                          )}`}
                        >
                          {link.indexedUrl.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* External Tier-2 Google Sheets / Docs */}
          {tier2Links.length > 0 && (
            <section className="mt-8">
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-500">
                External Tier-2 Aggregators ({tier2Links.length})
              </h2>
              <div className="grid gap-3 md:grid-cols-2">
                {tier2Links.map((link) => (
                  <a
                    key={link.id}
                    href={link.indexedUrl.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 hover:border-indigo-300 hover:bg-white"
                  >
                    <div>
                      <div className="text-xs font-semibold text-emerald-700">
                        {link.indexedUrl.platform}
                      </div>
                      <div className="mt-0.5 text-sm font-semibold text-slate-900">
                        {link.indexedUrl.title || link.indexedUrl.url}
                      </div>
                      <div className="mt-1 break-all font-mono text-[11px] text-slate-500">
                        {link.indexedUrl.url}
                      </div>
                    </div>
                    <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" />
                  </a>
                ))}
              </div>
            </section>
          )}
        </article>
      </main>
    </div>
  );
}

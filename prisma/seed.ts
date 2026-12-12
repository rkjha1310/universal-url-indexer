import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const existingUrls = await prisma.indexedUrl.count();
  const existingCampaigns = await prisma.campaign.count();

  if (existingUrls > 0 || existingCampaigns > 0) {
    console.log(
      `Database already contains ${existingUrls} URL(s) and ${existingCampaigns} campaign(s). Skipping seed to preserve existing data.`
    );
    return;
  }

  console.log('Seeding Universal URL & Link Stack Indexer database...');

  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || 'https://indexer.ratishjha.com'
  ).replace(/\/+$/, '');
  const now = new Date();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 60 * 60 * 1000);
  const hoursFromNow = (h: number) => new Date(now.getTime() + h * 60 * 60 * 1000);

  // Campaign 1: Active 3-tier Link Stack Campaign (62.5% Tier-1 indexed -> Wave 2 scheduled)
  const campaign1 = await prisma.campaign.create({
    data: {
      name: 'SaaS SEO Audit 2026 Authority Stack',
      slug: 'saas-seo-audit-2026-stack',
      description:
        '3-tier Parasite SEO & Link Stack pushing authority signals from Google Sheets/Docs and our Stack Hub through Tier-1 social/parasite posts to the main SaaS SEO Audit guide and PDF.',
      generateStackHub: true,
      wave1Status: 'SENT',
      wave1SentAt: hoursAgo(6),
      wave2Status: 'SCHEDULED',
      wave2ScheduledAt: hoursFromNow(18),
    },
  });

  const c1Urls = [
    // TARGET
    {
      url: 'https://growthstack.example.com/saas-seo-audit-checklist-2026',
      platform: 'Website',
      urlType: 'WEBSITE',
      title: 'The Complete SaaS SEO Audit Checklist for 2026 | GrowthStack',
      description:
        'Step-by-step technical, programmatic, and parasite SEO audit framework for B2B SaaS teams.',
      status: 'INDEXED',
      pingCount: 3,
      lastPingedAt: hoursAgo(6),
      indexedAt: hoursAgo(3),
      tier: 'TARGET',
      notes: 'Primary money page',
    },
    {
      url: 'https://growthstack.example.com/assets/saas-seo-audit-whitepaper-2026.pdf',
      platform: 'PDF Document',
      urlType: 'PDF',
      title: '2026 SaaS Technical SEO Benchmark Report (PDF)',
      description:
        'Downloadable 28-page research PDF analyzing crawl budgets and indexation speed across 400 SaaS domains.',
      status: 'CRAWLED',
      pingCount: 2,
      lastPingedAt: hoursAgo(6),
      tier: 'TARGET',
      notes: 'Lead magnet PDF',
    },
    // TIER 1 (8 URLs: 5 INDEXED, 2 CRAWLED, 1 PINGED => 62.5% indexed)
    {
      url: 'https://www.youtube.com/watch?v=saas-seo-audit-2026',
      platform: 'YouTube',
      urlType: 'SOCIAL_POST',
      title: 'How to Run a 2026 SaaS SEO Audit in 15 Minutes (Video Walkthrough)',
      description:
        'Full walkthrough of our SaaS SEO Audit checklist with live Screaming Frog and Search Console examples.',
      status: 'INDEXED',
      pingCount: 2,
      lastPingedAt: hoursAgo(6),
      indexedAt: hoursAgo(4),
      tier: 'TIER1',
      notes: 'YouTube video + pinned money link',
    },
    {
      url: 'https://www.facebook.com/growthstackhq/posts/saas-seo-audit-2026',
      platform: 'Facebook Pages',
      urlType: 'SOCIAL_POST',
      title: 'GrowthStack HQ - 2026 SaaS SEO Audit Checklist',
      description:
        'Public Facebook Company Page post summarizing the 5 highest-ROI technical fixes for SaaS blogs.',
      status: 'INDEXED',
      pingCount: 2,
      lastPingedAt: hoursAgo(6),
      indexedAt: hoursAgo(4),
      tier: 'TIER1',
      notes: 'Public FB company page post',
    },
    {
      url: 'https://www.linkedin.com/pulse/saas-seo-audit-framework-2026-growthstack',
      platform: 'LinkedIn',
      urlType: 'SOCIAL_POST',
      title: 'SaaS SEO Audit Framework 2026 | LinkedIn Pulse',
      description:
        'Executive breakdown of indexation bottlenecks and link-stacking workflows for B2B growth.',
      status: 'INDEXED',
      pingCount: 2,
      lastPingedAt: hoursAgo(6),
      indexedAt: hoursAgo(3),
      tier: 'TIER1',
      notes: 'LinkedIn Pulse article',
    },
    {
      url: 'https://sites.google.com/view/saas-seo-audit-2026/home',
      platform: 'Google Sites',
      urlType: 'GOOGLE_STACK',
      title: 'SaaS SEO Audit 2026 Resource Hub - Google Sites',
      description:
        'Curated Google Site embedding the YouTube walkthrough, checklist PDF, and key audit templates.',
      status: 'INDEXED',
      pingCount: 2,
      lastPingedAt: hoursAgo(6),
      indexedAt: hoursAgo(5),
      tier: 'TIER1',
      notes: 'Google Sites Tier-1 property',
    },
    {
      url: 'https://paragraph.com/@growthstack/saas-seo-audit-2026',
      platform: 'Paragraph.com',
      urlType: 'SOCIAL_POST',
      title: 'Parasite & Technical SEO for SaaS in 2026 — Paragraph',
      description:
        'Long-form web3-native editorial covering crawl discovery feeds and structured schema hubs.',
      status: 'INDEXED',
      pingCount: 2,
      lastPingedAt: hoursAgo(6),
      indexedAt: hoursAgo(2),
      tier: 'TIER1',
      notes: 'Paragraph.com article',
    },
    {
      url: 'https://growthstack.mataroa.blog/saas-seo-audit-notes-2026/',
      platform: 'Mataroa',
      urlType: 'SOCIAL_POST',
      title: 'SaaS SEO Audit Field Notes — Mataroa Blog',
      description:
        'Minimalist HTML notes on canonical tags, XML discovery sitemaps, and Tier-2 link stacking.',
      status: 'CRAWLED',
      pingCount: 2,
      lastPingedAt: hoursAgo(6),
      tier: 'TIER1',
      notes: 'Mataroa post',
    },
    {
      url: 'https://whtwnd.com/growthstack.bsky.social/saas-seo-audit-2026',
      platform: 'Whitewind',
      urlType: 'SOCIAL_POST',
      title: 'Whitewind: 2026 SaaS SEO Audit & Indexation Stack',
      description:
        'ATProto markdown post linking back to the GrowthStack 2026 SEO audit checklist.',
      status: 'CRAWLED',
      pingCount: 1,
      lastPingedAt: hoursAgo(6),
      tier: 'TIER1',
      notes: 'Whitewind post',
    },
    {
      url: 'https://www.pinterest.com/pin/saas-seo-audit-infographic-2026/',
      platform: 'Pinterest',
      urlType: 'SOCIAL_POST',
      title: 'SaaS SEO Audit 2026 Infographic Pin',
      description:
        'Visual checklist pin linking to the complete SaaS SEO Audit guide.',
      status: 'PINGED',
      pingCount: 1,
      lastPingedAt: hoursAgo(6),
      tier: 'TIER1',
      notes: 'Pinterest visual pin',
    },
    // TIER 2 (Google Sheet + Google Doc + Auto-generated Stack Hub)
    {
      url: 'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit',
      platform: 'Google Sheets',
      urlType: 'GOOGLE_STACK',
      title: 'SaaS SEO Audit 2026 — Master Tier-2 Link Sheet',
      description:
        'Public Google Sheet aggregating all Tier-1 social/parasite posts and target URLs with anchor notes.',
      status: 'INDEXED',
      pingCount: 3,
      lastPingedAt: hoursAgo(6),
      indexedAt: hoursAgo(4),
      tier: 'TIER2',
      notes: 'Public Google Sheet Tier-2 Hub',
    },
    {
      url: 'https://docs.google.com/document/d/195j9eDD3ccgjQRttHhJPymLJUCOUjs-jmwTrekvdjFE/edit',
      platform: 'Google Docs',
      urlType: 'GOOGLE_STACK',
      title: 'SaaS SEO Audit 2026 — Public Google Doc Reference Stack',
      description:
        'Public Google Doc containing contextual summaries and citations for every Tier-1 URL.',
      status: 'CRAWLED',
      pingCount: 2,
      lastPingedAt: hoursAgo(6),
      tier: 'TIER2',
      notes: 'Public Google Doc Tier-2 Hub',
    },
    {
      url: `${siteUrl}/stack/saas-seo-audit-2026-stack`,
      platform: 'Stack Hub',
      urlType: 'STACK_HUB',
      title: 'SaaS SEO Audit 2026 Authority Stack — Tier-2 Schema Hub',
      description:
        'Auto-generated crawl-optimized Tier-2 link hub with ItemList and Article JSON-LD schema.',
      status: 'INDEXED',
      pingCount: 2,
      lastPingedAt: hoursAgo(6),
      indexedAt: hoursAgo(5),
      tier: 'TIER2',
      notes: 'Auto-generated /stack/[slug] hub',
    },
  ];

  for (const item of c1Urls) {
    const createdUrl = await prisma.indexedUrl.create({
      data: {
        url: item.url,
        platform: item.platform,
        urlType: item.urlType,
        title: item.title,
        description: item.description,
        status: item.status,
        pingCount: item.pingCount,
        lastPingedAt: item.lastPingedAt,
        indexedAt: item.indexedAt ?? null,
        inSitemap: true,
        inRss: true,
      },
    });

    await prisma.campaignLink.create({
      data: {
        campaignId: campaign1.id,
        indexedUrlId: createdUrl.id,
        tier: item.tier,
        notes: item.notes,
      },
    });

    await prisma.pingLog.create({
      data: {
        campaignId: campaign1.id,
        indexedUrlId: createdUrl.id,
        channel: item.tier === 'TIER2' ? 'DISCOVERY_HUB' : 'SITEMAP_PING',
        wave: 'WAVE_1',
        status: 'SUCCESS',
        statusCode: 200,
        message: `Wave 1 pushed ${item.platform} URL to Discovery Sitemap & RSS feeder`,
        createdAt: hoursAgo(6),
      },
    });
  }

  // Campaign 2: Completed high-indexation campaign (100% Tier-1 indexed)
  const campaign2 = await prisma.campaign.create({
    data: {
      name: 'Local HVAC Emergency Guide Stack',
      slug: 'local-hvac-emergency-guide-stack',
      description:
        'High-velocity local service authority stack with 100% Tier-1 indexation achieved after Wave 1.',
      generateStackHub: true,
      wave1Status: 'SENT',
      wave1SentAt: hoursAgo(30),
      wave2Status: 'COMPLETED',
      wave2ScheduledAt: hoursAgo(6),
      wave2ExecutedAt: hoursAgo(6),
    },
  });

  const c2Urls = [
    {
      url: 'https://apexhvac.example.com/emergency-ac-repair-austin',
      platform: 'Website',
      urlType: 'WEBSITE',
      title: '24/7 Emergency AC Repair in Austin, TX | Apex HVAC',
      description: 'Fast same-day air conditioning diagnostics and repair across Austin.',
      status: 'INDEXED',
      tier: 'TARGET',
    },
    {
      url: 'https://www.youtube.com/watch?v=austin-ac-repair-tips',
      platform: 'YouTube',
      urlType: 'SOCIAL_POST',
      title: '5 Signs Your AC Compressor Is Failing (Austin Homeowner Guide)',
      description: 'Quick diagnostic checklist before calling an emergency HVAC technician.',
      status: 'INDEXED',
      tier: 'TIER1',
    },
    {
      url: 'https://www.facebook.com/apexhvacaustin/posts/ac-checklist',
      platform: 'Facebook Pages',
      urlType: 'SOCIAL_POST',
      title: 'Apex HVAC Austin — Summer AC Maintenance Post',
      description: 'Public Facebook Page post with thermostat troubleshooting steps.',
      status: 'INDEXED',
      tier: 'TIER1',
    },
    {
      url: 'https://www.linkedin.com/posts/apex-hvac-austin-commercial-cooling',
      platform: 'LinkedIn',
      urlType: 'SOCIAL_POST',
      title: 'Commercial Cooling Uptime Checklist | Apex HVAC',
      description: 'LinkedIn update for Austin facility managers.',
      status: 'INDEXED',
      tier: 'TIER1',
    },
    {
      url: `${siteUrl}/stack/local-hvac-emergency-guide-stack`,
      platform: 'Stack Hub',
      urlType: 'STACK_HUB',
      title: 'Local HVAC Emergency Guide Stack — Tier-2 Schema Hub',
      description: 'Auto-generated Tier-2 link hub for Local HVAC Emergency Guide Stack.',
      status: 'INDEXED',
      tier: 'TIER2',
    },
  ];

  for (const item of c2Urls) {
    const createdUrl = await prisma.indexedUrl.create({
      data: {
        url: item.url,
        platform: item.platform,
        urlType: item.urlType,
        title: item.title,
        description: item.description,
        status: item.status,
        pingCount: 2,
        lastPingedAt: hoursAgo(30),
        indexedAt: hoursAgo(12),
        inSitemap: true,
        inRss: true,
      },
    });

    await prisma.campaignLink.create({
      data: {
        campaignId: campaign2.id,
        indexedUrlId: createdUrl.id,
        tier: item.tier,
      },
    });
  }

  // Standalone URLs (for the Single / Bulk URL Indexer tab)
  const standalone = [
    {
      url: 'https://growthstack.example.com/pricing',
      platform: 'Website',
      urlType: 'WEBSITE',
      title: 'GrowthStack Pricing & Enterprise Plans',
      description: 'Transparent SaaS SEO tooling pricing.',
      status: 'INDEXED',
      pingCount: 1,
      lastPingedAt: hoursAgo(10),
      indexedAt: hoursAgo(8),
    },
    {
      url: 'https://www.instagram.com/p/C9xDemoSeoCarousel/',
      platform: 'Instagram',
      urlType: 'SOCIAL_POST',
      title: 'Instagram Carousel: 7 Schema Markup Wins',
      description: 'Visual carousel breaking down ItemList and Article JSON-LD.',
      status: 'PINGED',
      pingCount: 1,
      lastPingedAt: hoursAgo(2),
    },
    {
      url: 'https://plurk.com/p/3f9k2l-seo-indexing',
      platform: 'Plurk',
      urlType: 'SOCIAL_POST',
      title: 'Plurk: Discovery Sitemap Ping Workflow',
      description: 'Short social bookmark pointing to our discovery sitemap.',
      status: 'CRAWLED',
      pingCount: 1,
      lastPingedAt: hoursAgo(5),
    },
  ];

  for (const item of standalone) {
    const created = await prisma.indexedUrl.create({
      data: {
        ...item,
        inSitemap: true,
        inRss: true,
      },
    });

    await prisma.pingLog.create({
      data: {
        indexedUrlId: created.id,
        channel: 'INDEXNOW',
        wave: 'SINGLE',
        status: 'NO_KEY_CONFIGURED',
        statusCode: null,
        message: 'INDEXNOW_API_KEY not configured (queued in Discovery Sitemap & RSS feeder)',
        createdAt: item.lastPingedAt,
      },
    });
  }

  console.log('Seed completed: 2 Campaigns, 21 IndexedUrls, and PingLogs created.');
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

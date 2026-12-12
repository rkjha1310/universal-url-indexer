import { google } from 'googleapis';
import { prisma } from './prisma';
import { getConfigValue } from './settings';

export interface DispatchWaveOptions {
  urlIds: string[];
  campaignId?: string;
  wave: 'SINGLE' | 'WAVE_1' | 'WAVE_2';
  siteUrl?: string;
}

function getHostname(rawUrl: string): string | null {
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return null;
  }
}

async function sendGoogleIndexingNotification(
  url: string,
  serviceAccountJson: string
): Promise<{ status: 'SUCCESS' | 'FAILED'; statusCode: number; message: string }> {
  try {
    const credentials = JSON.parse(serviceAccountJson);
    const auth = new google.auth.GoogleAuth({
      credentials,
      scopes: ['https://www.googleapis.com/auth/indexing'],
    });
    const indexing = google.indexing({ version: 'v3', auth });

    const res = await indexing.urlNotifications.publish({
      requestBody: {
        url,
        type: 'URL_UPDATED',
      },
    });

    const notifyTime =
      res.data?.urlNotificationMetadata?.latestUpdate?.notifyTime || 'accepted';
    return {
      status: 'SUCCESS',
      statusCode: res.status || 200,
      message: `Google Indexing API URL_UPDATED accepted (${notifyTime})`,
    };
  } catch (err: unknown) {
    const e = err as { code?: number; status?: number; message?: string };
    const statusCode = Number(e?.code || e?.status || 500);
    return {
      status: 'FAILED',
      statusCode: Number.isFinite(statusCode) ? statusCode : 500,
      message: `Google Indexing API error: ${e?.message || 'Unknown error'}`.slice(0, 280),
    };
  }
}

async function sendIndexNowBatch(
  urlList: string[],
  siteUrl: string,
  apiKey: string
): Promise<{ status: 'SUCCESS' | 'FAILED'; statusCode: number; message: string }> {
  try {
    const host = getHostname(siteUrl) || 'indexer.ratishjha.com';
    const keyLocation = `${siteUrl.replace(/\/+$/, '')}/${apiKey}.txt`;

    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host,
        key: apiKey,
        keyLocation,
        urlList,
      }),
    });

    const text = await res.text().catch(() => '');
    const ok = res.status >= 200 && res.status < 300;
    return {
      status: ok ? 'SUCCESS' : 'FAILED',
      statusCode: res.status,
      message: ok
        ? `IndexNow HTTP ${res.status} accepted ${urlList.length} URL(s) (host: ${host})`
        : `IndexNow HTTP ${res.status}: ${text || res.statusText}`.slice(0, 280),
    };
  } catch (err) {
    return {
      status: 'FAILED',
      statusCode: 500,
      message: `IndexNow network error: ${err instanceof Error ? err.message : 'Unknown error'}`.slice(0, 280),
    };
  }
}

/**
 * Dispatches a batch of URLs into:
 * 1. Discovery Feeder Sitemap & RSS Feed
 * 2. Real IndexNow API (for owned-domain, /stack/*, and /feed/* URLs)
 * 3. Real Google Indexing API (for /stack/* hubs and owned-domain URLs)
 */
export async function dispatchIndexingWave({
  urlIds,
  campaignId,
  wave,
  siteUrl: providedSiteUrl,
}: DispatchWaveOptions) {
  if (urlIds.length === 0) return { processed: 0, logs: [] };

  const now = new Date();
  const urls = await prisma.indexedUrl.findMany({
    where: { id: { in: urlIds } },
  });

  const configuredSiteUrl = await getConfigValue('NEXT_PUBLIC_SITE_URL');
  const siteUrl = (
    providedSiteUrl ||
    configuredSiteUrl ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    'https://indexer.ratishjha.com'
  ).replace(/\/+$/, '');
  const siteHost = getHostname(siteUrl);

  const [indexNowKey, googleServiceAccountJson] = await Promise.all([
    getConfigValue('INDEXNOW_API_KEY'),
    getConfigValue('GOOGLE_SERVICE_ACCOUNT_JSON'),
  ]);

  const logs = [];
  const indexNowEligible: Array<{ id: string; url: string }> = [];

  for (const item of urls) {
    await prisma.indexedUrl.update({
      where: { id: item.id },
      data: {
        inSitemap: true,
        inRss: true,
        pingCount: { increment: 1 },
        lastPingedAt: now,
        status: item.status === 'QUEUED' ? 'PINGED' : item.status,
      },
    });

    // 1. Discovery Sitemap & RSS Feeder log
    const feedLog = await prisma.pingLog.create({
      data: {
        campaignId: campaignId ?? null,
        indexedUrlId: item.id,
        channel: item.urlType === 'STACK_HUB' ? 'DISCOVERY_HUB' : 'SITEMAP_PING',
        wave,
        status: 'SUCCESS',
        statusCode: 200,
        message: `${wave}: Published ${item.platform} URL to /feed/discovery-sitemap.xml & /feed/rss.xml`,
      },
    });
    logs.push(feedLog);

    const itemHost = getHostname(item.url);
    const isOwnedOrHub =
      item.urlType === 'STACK_HUB' ||
      item.url.includes('/stack/') ||
      item.url.includes('/feed/') ||
      (siteHost !== null && itemHost === siteHost);

    if (isOwnedOrHub) {
      indexNowEligible.push({ id: item.id, url: item.url });

      // 2. Real Google Indexing API for /stack/* hubs and owned domains
      if (googleServiceAccountJson) {
        const result = await sendGoogleIndexingNotification(
          item.url,
          googleServiceAccountJson
        );
        const gLog = await prisma.pingLog.create({
          data: {
            campaignId: campaignId ?? null,
            indexedUrlId: item.id,
            channel: 'GOOGLE_INDEXING_API',
            wave,
            status: result.status,
            statusCode: result.statusCode,
            message: `${wave}: ${result.message}`,
          },
        });
        logs.push(gLog);
      } else {
        const gLog = await prisma.pingLog.create({
          data: {
            campaignId: campaignId ?? null,
            indexedUrlId: item.id,
            channel: 'GOOGLE_INDEXING_API',
            wave,
            status: 'NO_KEY_CONFIGURED',
            statusCode: null,
            message: `${wave}: GOOGLE_SERVICE_ACCOUNT_JSON not configured (set in .env or Settings)`,
          },
        });
        logs.push(gLog);
      }
    }
  }

  // 3. Real IndexNow batch submission for owned-domain, /stack/*, and /feed/* URLs
  const feedUrls = [
    `${siteUrl}/feed/discovery-sitemap.xml`,
    `${siteUrl}/feed/rss.xml`,
  ];
  const indexNowUrlList = Array.from(
    new Set([...indexNowEligible.map((u) => u.url), ...feedUrls])
  );

  if (indexNowUrlList.length > 0) {
    if (indexNowKey) {
      const inResult = await sendIndexNowBatch(
        indexNowUrlList,
        siteUrl,
        indexNowKey
      );
      const inLog = await prisma.pingLog.create({
        data: {
          campaignId: campaignId ?? null,
          indexedUrlId: indexNowEligible[0]?.id ?? null,
          channel: 'INDEXNOW',
          wave,
          status: inResult.status,
          statusCode: inResult.statusCode,
          message: `${wave}: ${inResult.message}`,
        },
      });
      logs.push(inLog);
    } else {
      const inLog = await prisma.pingLog.create({
        data: {
          campaignId: campaignId ?? null,
          indexedUrlId: indexNowEligible[0]?.id ?? null,
          channel: 'INDEXNOW',
          wave,
          status: 'NO_KEY_CONFIGURED',
          statusCode: null,
          message: `${wave}: INDEXNOW_API_KEY not configured (set in .env or Settings)`,
        },
      });
      logs.push(inLog);
    }
  }

  return { processed: urls.length, logs };
}

/**
 * Evaluates Wave 2 Reinforcement for a campaign:
 * Re-pings any Tier-2 hub URLs if fewer than 80% of Tier-1 child links are INDEXED.
 */
export async function evaluateWave2Reinforcement(
  campaignId: string,
  siteUrl?: string
) {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: {
      links: {
        include: { indexedUrl: true },
      },
    },
  });

  if (!campaign) {
    throw new Error('Campaign not found');
  }

  const tier1Links = campaign.links.filter((l) => l.tier === 'TIER1');
  const tier2Links = campaign.links.filter((l) => l.tier === 'TIER2');

  const totalTier1 = tier1Links.length;
  const indexedTier1 = tier1Links.filter((l) => l.indexedUrl.status === 'INDEXED').length;
  const ratio = totalTier1 > 0 ? indexedTier1 / totalTier1 : 1;
  const now = new Date();

  if (ratio < 0.8 && tier2Links.length > 0) {
    const tier2Ids = tier2Links.map((l) => l.indexedUrlId);
    const dispatchResult = await dispatchIndexingWave({
      urlIds: tier2Ids,
      campaignId: campaign.id,
      wave: 'WAVE_2',
      siteUrl,
    });

    const updated = await prisma.campaign.update({
      where: { id: campaign.id },
      data: {
        wave2Status: 'TRIGGERED',
        wave2ExecutedAt: now,
      },
    });

    return {
      action: 'REINFORCED_TIER2',
      tier1IndexedPct: Math.round(ratio * 100),
      thresholdPct: 80,
      repingedTier2Count: tier2Ids.length,
      campaign: updated,
      dispatchResult,
    };
  }

  const updated = await prisma.campaign.update({
    where: { id: campaign.id },
    data: {
      wave2Status: 'COMPLETED',
      wave2ExecutedAt: now,
    },
  });

  return {
    action: 'THRESHOLD_MET',
    tier1IndexedPct: Math.round(ratio * 100),
    thresholdPct: 80,
    repingedTier2Count: 0,
    campaign: updated,
  };
}

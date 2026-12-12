import * as cheerio from 'cheerio';

export interface UrlClassification {
  platform: string;
  urlType: 'WEBSITE' | 'PDF' | 'SOCIAL_POST' | 'GOOGLE_STACK' | 'STACK_HUB';
}

export function classifyUrl(rawUrl: string): UrlClassification {
  const lower = rawUrl.toLowerCase();

  if (lower.includes('/stack/')) {
    return { platform: 'Stack Hub', urlType: 'STACK_HUB' };
  }
  if (lower.endsWith('.pdf') || lower.includes('.pdf?')) {
    return { platform: 'PDF Document', urlType: 'PDF' };
  }
  if (lower.includes('docs.google.com/spreadsheets')) {
    return { platform: 'Google Sheets', urlType: 'GOOGLE_STACK' };
  }
  if (lower.includes('docs.google.com/document')) {
    return { platform: 'Google Docs', urlType: 'GOOGLE_STACK' };
  }
  if (lower.includes('sites.google.com')) {
    return { platform: 'Google Sites', urlType: 'GOOGLE_STACK' };
  }
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) {
    return { platform: 'YouTube', urlType: 'SOCIAL_POST' };
  }
  if (lower.includes('facebook.com') || lower.includes('fb.com')) {
    return { platform: 'Facebook Pages', urlType: 'SOCIAL_POST' };
  }
  if (lower.includes('linkedin.com')) {
    return { platform: 'LinkedIn', urlType: 'SOCIAL_POST' };
  }
  if (lower.includes('instagram.com')) {
    return { platform: 'Instagram', urlType: 'SOCIAL_POST' };
  }
  if (lower.includes('pinterest.com') || lower.includes('pin.it')) {
    return { platform: 'Pinterest', urlType: 'SOCIAL_POST' };
  }
  if (lower.includes('mataroa.blog')) {
    return { platform: 'Mataroa', urlType: 'SOCIAL_POST' };
  }
  if (lower.includes('paragraph.com') || lower.includes('paragraph.xyz')) {
    return { platform: 'Paragraph.com', urlType: 'SOCIAL_POST' };
  }
  if (lower.includes('whtwnd.com') || lower.includes('whitewind')) {
    return { platform: 'Whitewind', urlType: 'SOCIAL_POST' };
  }
  if (lower.includes('plurk.com')) {
    return { platform: 'Plurk', urlType: 'SOCIAL_POST' };
  }
  if (lower.includes('twitter.com') || lower.includes('x.com')) {
    return { platform: 'X (Twitter)', urlType: 'SOCIAL_POST' };
  }

  return { platform: 'Website', urlType: 'WEBSITE' };
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || `campaign-${Date.now()}`;
}

export function parseUrlLines(text: string): string[] {
  return Array.from(
    new Set(
      text
        .split(/[\r\n,]+/)
        .map((line) => line.trim())
        .filter((line) => /^https?:\/\//i.test(line))
    )
  );
}

export async function fetchUrlMetadata(url: string): Promise<{
  title: string;
  description: string;
}> {
  const fallback = buildFallbackMetadata(url);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; UniversalIndexerBot/1.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    clearTimeout(timer);

    if (!res.ok) {
      return fallback;
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('text/html')) {
      return fallback;
    }

    const html = await res.text();
    const $ = cheerio.load(html);
    const title =
      $('meta[property="og:title"]').attr('content')?.trim() ||
      $('title').first().text().trim() ||
      fallback.title;
    const description =
      $('meta[name="description"]').attr('content')?.trim() ||
      $('meta[property="og:description"]').attr('content')?.trim() ||
      fallback.description;

    return {
      title: title.slice(0, 180),
      description: description.slice(0, 320),
    };
  } catch {
    return fallback;
  }
}

export function buildFallbackMetadata(url: string): {
  title: string;
  description: string;
} {
  const { platform } = classifyUrl(url);
  try {
    const parsed = new URL(url);
    const pathPart = parsed.pathname.replace(/\/+$/, '').split('/').filter(Boolean).pop() || parsed.hostname;
    const readable = decodeURIComponent(pathPart)
      .replace(/[-_]+/g, ' ')
      .replace(/\.\w+$/, '')
      .trim();
    const title = readable
      ? `${platform}: ${readable.charAt(0).toUpperCase() + readable.slice(1)}`
      : `${platform} Resource (${parsed.hostname})`;
    return {
      title: title.slice(0, 180),
      description: `Indexed ${platform} reference at ${parsed.hostname}${parsed.pathname}`,
    };
  } catch {
    return {
      title: `${platform} Link`,
      description: `Indexed ${platform} reference`,
    };
  }
}

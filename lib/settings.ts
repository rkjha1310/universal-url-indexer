import { prisma } from './prisma';

export type SettingKey =
  | 'INDEXNOW_API_KEY'
  | 'GOOGLE_SERVICE_ACCOUNT_JSON'
  | 'SERPER_API_KEY'
  | 'NEXT_PUBLIC_SITE_URL';

export async function getConfigValue(key: SettingKey): Promise<string | null> {
  try {
    const row = await prisma.appSetting.findUnique({ where: { key } });
    if (row && row.value.trim()) {
      return row.value.trim();
    }
  } catch {
    // Fallback to env if DB not ready
  }

  const envVal = process.env[key]?.trim();
  return envVal ? envVal : null;
}

export async function getAllConfigStatus() {
  const [indexNowKey, googleJson, serperKey, siteUrl] = await Promise.all([
    getConfigValue('INDEXNOW_API_KEY'),
    getConfigValue('GOOGLE_SERVICE_ACCOUNT_JSON'),
    getConfigValue('SERPER_API_KEY'),
    getConfigValue('NEXT_PUBLIC_SITE_URL'),
  ]);

  return {
    hasIndexNowKey: Boolean(indexNowKey),
    indexNowKeyPreview: indexNowKey ? `${indexNowKey.slice(0, 6)}...` : null,
    hasGoogleServiceAccount: Boolean(googleJson),
    hasSerperKey: Boolean(serperKey),
    siteUrl: siteUrl || null,
  };
}

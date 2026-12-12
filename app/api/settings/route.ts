import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAllConfigStatus, type SettingKey } from '@/lib/settings';

const ALLOWED_KEYS: SettingKey[] = [
  'INDEXNOW_API_KEY',
  'GOOGLE_SERVICE_ACCOUNT_JSON',
  'SERPER_API_KEY',
  'NEXT_PUBLIC_SITE_URL',
];

export async function GET() {
  const status = await getAllConfigStatus();
  return NextResponse.json(status);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    for (const key of ALLOWED_KEYS) {
      if (typeof body[key] === 'string') {
        const val = body[key].trim();
        if (val) {
          if (key === 'GOOGLE_SERVICE_ACCOUNT_JSON') {
            try {
              const parsed = JSON.parse(val);
              if (!parsed.client_email || !parsed.private_key) {
                return NextResponse.json(
                  { error: 'GOOGLE_SERVICE_ACCOUNT_JSON must contain client_email and private_key.' },
                  { status: 400 }
                );
              }
            } catch {
              return NextResponse.json(
                { error: 'GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON.' },
                { status: 400 }
              );
            }
          }

          await prisma.appSetting.upsert({
            where: { key },
            update: { value: val },
            create: { key, value: val },
          });
        } else {
          await prisma.appSetting.deleteMany({ where: { key } });
        }
      }
    }

    const status = await getAllConfigStatus();
    return NextResponse.json({ saved: true, ...status });
  } catch (error) {
    console.error('POST /api/settings error:', error);
    return NextResponse.json({ error: 'Failed to save settings' }, { status: 500 });
  }
}

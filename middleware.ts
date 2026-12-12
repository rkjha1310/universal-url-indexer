import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const ua = request.headers.get('user-agent') || '';
  const isGooglebot = /googlebot/i.test(ua);
  const isBingbot = /bingbot/i.test(ua);

  if (isGooglebot || isBingbot) {
    const botName = isGooglebot ? 'Googlebot' : 'Bingbot';
    const pathname = request.nextUrl.pathname;
    const origin = request.nextUrl.origin;

    // Non-blocking notify to Node runtime handler so SQLite/Prisma updates cleanly
    fetch(`${origin}/api/internal/bot-crawl`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pathname,
        botName,
        userAgent: ua.slice(0, 200),
      }),
    }).catch(() => {
      // Never block bot response if logging fails
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/stack/:path*', '/feed/:path*'],
};

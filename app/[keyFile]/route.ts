import { getConfigValue } from '@/lib/settings';

export async function GET(
  _request: Request,
  context: { params: Promise<{ keyFile: string }> }
) {
  const { keyFile } = await context.params;
  const apiKey = await getConfigValue('INDEXNOW_API_KEY');

  if (!apiKey || keyFile !== `${apiKey}.txt`) {
    return new Response('Not Found', { status: 404 });
  }

  return new Response(apiKey, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}

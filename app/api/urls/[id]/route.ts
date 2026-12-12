import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { dispatchIndexingWave } from '@/lib/indexing-engine';
import { getSiteUrlFromRequest } from '@/lib/site-url';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();

    if (body.action === 'REPING') {
      const dispatch = await dispatchIndexingWave({
        urlIds: [id],
        wave: 'SINGLE',
        siteUrl: getSiteUrlFromRequest(request),
      });
      const updated = await prisma.indexedUrl.findUnique({ where: { id } });
      return NextResponse.json({ url: updated, dispatch });
    }

    const validStatuses = ['QUEUED', 'PINGED', 'CRAWLED', 'INDEXED', 'FAILED'];
    if (body.status && !validStatuses.includes(body.status)) {
      return NextResponse.json({ error: 'Invalid status value' }, { status: 400 });
    }

    const updated = await prisma.indexedUrl.update({
      where: { id },
      data: {
        ...(body.status ? { status: body.status } : {}),
        ...(body.status === 'INDEXED' ? { indexedAt: new Date() } : {}),
        ...(typeof body.title === 'string' ? { title: body.title } : {}),
        ...(typeof body.description === 'string' ? { description: body.description } : {}),
      },
    });

    return NextResponse.json({ url: updated });
  } catch (error) {
    console.error('PATCH /api/urls/[id] error:', error);
    return NextResponse.json({ error: 'Failed to update URL' }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.indexedUrl.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error('DELETE /api/urls/[id] error:', error);
    return NextResponse.json({ error: 'Failed to delete URL' }, { status: 500 });
  }
}

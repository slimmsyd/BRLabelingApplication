import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { isAdminOrQCUser } from '@/lib/permissions';
import {
  buildRoundEventRow,
  generateRoundCsv,
  parseTimeToSeconds,
} from '@/lib/reports/round-events';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 80);
}

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { accountType: true, email: true },
    });
    if (!isAdminOrQCUser(user)) {
      return NextResponse.json(
        { error: 'Forbidden - Admin or QC access required' },
        { status: 403 }
      );
    }

    const videoId = request.nextUrl.searchParams.get('videoId');
    const reqId = Math.random().toString(36).slice(2, 8);
    console.log(`[ROUND-EXPORT ${reqId}] IN  url=${request.url} videoId=${videoId}`);
    if (!videoId) {
      console.log(`[ROUND-EXPORT ${reqId}] REJECT missing videoId`);
      return NextResponse.json({ error: 'videoId is required' }, { status: 400 });
    }

    const video = await prisma.video.findUnique({ where: { id: videoId } });
    if (!video) {
      console.log(`[ROUND-EXPORT ${reqId}] REJECT video not found for id=${videoId}`);
      return NextResponse.json({ error: 'Video not found' }, { status: 404 });
    }
    console.log(`[ROUND-EXPORT ${reqId}] LOOKUP video.id=${video.id} title="${video.title}" round=${video.round} boxer1="${video.boxer1}" boxer2="${video.boxer2}"`);

    const events = await prisma.event.findMany({
      where: { assignment: { videoId } },
      include: { assignment: { include: { video: true } } },
    });
    console.log(`[ROUND-EXPORT ${reqId}] EVENTS count=${events.length}`);

    const sorted = [...events].sort(
      (a, b) => parseTimeToSeconds(a.startTime) - parseTimeToSeconds(b.startTime)
    );

    const rows = sorted.map(buildRoundEventRow);

    const csv = generateRoundCsv(rows);
    const filename = `round-${slugify(video.title)}-${video.id}.csv`;
    console.log(`[ROUND-EXPORT ${reqId}] OUT filename="${filename}" rows=${rows.length} bytes=${csv.length}`);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store, must-revalidate',
      },
    });
  } catch (error) {
    console.error('Round export error:', error);
    return NextResponse.json({ error: 'Failed to export round events' }, { status: 500 });
  }
}

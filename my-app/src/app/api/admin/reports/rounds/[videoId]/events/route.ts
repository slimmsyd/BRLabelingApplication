import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { isAdminOrQCUser } from '@/lib/permissions';
import { buildRoundEventRow, parseTimeToSeconds } from '@/lib/reports/round-events';
import { fightNameFromTitle } from '@/lib/reports/round-summary';

export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/reports/rounds/[videoId]/events
 * Every event for a single round using the same columns as the round CSV export.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ videoId: string }> }
) {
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

    const { videoId } = await params;

    const video = await prisma.video.findUnique({
      where: { id: videoId },
      select: {
        id: true,
        title: true,
        round: true,
        boxer1: true,
        boxer2: true,
        fightDate: true,
        archived: true,
        externalFightTitle: true,
        externalRoundId: true,
        fps: true,
      },
    });
    if (!video) {
      return NextResponse.json({ error: 'Video not found' }, { status: 404 });
    }

    const events = await prisma.event.findMany({
      where: { assignment: { videoId } },
      select: {
        id: true,
        assignmentId: true,
        startTime: true,
        endTime: true,
        boxer: true,
        punchType: true,
        hand: true,
        stance: true,
        target: true,
        punchResult: true,
        defenseType: true,
        punchQuality: true,
        knockdown: true,
        landed: true,
        cam: true,
        visibilityFlags: true,
        fightTitle: true,
        labeledBy: true,
        labeledByEmail: true,
        createdAt: true,
        updatedAt: true,
        flagged: true,
        assignment: {
          select: {
            labelType: true,
            status: true,
            username: true,
            userEmail: true,
            video: {
              select: {
                id: true,
                title: true,
                round: true,
                boxer1: true,
                boxer2: true,
                externalFightTitle: true,
                externalRoundId: true,
                fps: true,
              },
            },
          },
        },
      },
    });

    const sorted = [...events].sort(
      (a, b) => parseTimeToSeconds(a.startTime) - parseTimeToSeconds(b.startTime)
    );

    const rows = sorted.map((event) => ({
      ...buildRoundEventRow(event),
      flagged: event.flagged,
    }));

    return NextResponse.json(
      {
        video: {
          ...video,
          fightDate: video.fightDate.toISOString(),
          fightTitle: fightNameFromTitle(video.title) || video.title,
        },
        rows,
        count: rows.length,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[Reports API] Failed to load round events:', error);
    return NextResponse.json({ error: 'Failed to load round events' }, { status: 500 });
  }
}

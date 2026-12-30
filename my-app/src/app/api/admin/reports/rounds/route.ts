import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { isAdminOrQCUser } from '@/lib/permissions';
import { summarizeRounds } from '@/lib/reports/round-summary';

export const dynamic = 'force-dynamic';

// Safety ceiling, same as /api/videos — well above current volume (~700).
const VIDEOS_CAP = 5000;

/**
 * GET /api/admin/reports/rounds
 * One summary row per round (Video) for the admin Reports table.
 */
export async function GET() {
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

    const [videos, flaggedGroups] = await Promise.all([
      prisma.video.findMany({
        take: VIDEOS_CAP,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          round: true,
          boxer1: true,
          boxer2: true,
          fightDate: true,
          archived: true,
          updatedAt: true,
          assignments: {
            select: {
              id: true,
              labelType: true,
              status: true,
              username: true,
              userEmail: true,
              updatedAt: true,
              user: { select: { accountType: true } },
              _count: { select: { events: true } },
            },
          },
        },
      }),
      prisma.event.groupBy({
        by: ['assignmentId'],
        where: { flagged: true },
        _count: { _all: true },
      }),
    ]);

    const flaggedByAssignment = new Map(
      flaggedGroups.map((group) => [group.assignmentId, group._count._all])
    );

    const rounds = summarizeRounds(
      videos.map((video) => ({
        ...video,
        assignments: video.assignments.map((assignment) => ({
          ...assignment,
          eventCount: assignment._count.events,
        })),
      })),
      flaggedByAssignment
    );

    return NextResponse.json(
      { rounds },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[Reports API] Failed to load rounds:', error);
    return NextResponse.json({ error: 'Failed to load rounds' }, { status: 500 });
  }
}

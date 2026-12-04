import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { canImportModelLabels } from '@/lib/model-labels/import-access';
import { compareLabels, comparisonCsv } from '@/lib/model-labels/compare-labels';

export const dynamic = 'force-dynamic';

const EVENT_SELECT = {
  startTime: true,
  boxer: true,
  punchType: true,
  hand: true,
  target: true,
  punchResult: true,
} as const;

/**
 * GET /api/admin/model-labels/comparison?videoId=&labelType=OFFENSE&format=json|csv
 * Compares the human assignment on a fight with each model assignment of the same label type.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { accountType: true, email: true },
    });
    if (!user || !canImportModelLabels(user)) {
      return NextResponse.json(
        { error: 'Only an admin or round owner can compare model labels.' },
        { status: 403 },
      );
    }

    const params = request.nextUrl.searchParams;
    const videoId = params.get('videoId');
    const labelType = params.get('labelType') || 'OFFENSE';
    const format = params.get('format') || 'csv';
    if (!videoId) return NextResponse.json({ error: 'videoId is required' }, { status: 400 });

    const assignments = await prisma.videoAssignment.findMany({
      where: { videoId, labelType: labelType as never },
      select: {
        id: true,
        username: true,
        user: { select: { accountType: true } },
        events: { select: EVENT_SELECT },
      },
    });

    const humans = assignments.filter((a) => a.user.accountType !== 'MODEL' && a.events.length > 0);
    const models = assignments.filter((a) => a.user.accountType === 'MODEL' && a.events.length > 0);

    if (humans.length === 0 || models.length === 0) {
      return NextResponse.json(
        {
          error:
            'A comparison needs a human assignment and a model assignment with labels on this fight.',
        },
        { status: 400 },
      );
    }

    // When more than one human assignment exists, take the first. Assign normally keeps one.
    const human = humans[0];
    const comparisons = models.map((modelAssignment) => ({
      model: modelAssignment.username || 'Model',
      ...compareLabels(human.events, modelAssignment.events),
    }));

    if (format === 'json') {
      return NextResponse.json({
        comparisons: comparisons.map(({ model, summary }) => ({ model, summary })),
      });
    }

    const rows = comparisons.flatMap((comparison) =>
      comparison.pairs
        .filter((pair) => pair.status !== 'agree')
        .map((pair) => ({ ...pair, modelLabeler: comparison.model })),
    );
    const csv = comparisonCsv(rows);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="model-comparison-${videoId}-${labelType.toLowerCase()}.csv"`,
        'Cache-Control': 'no-store, must-revalidate',
      },
    });
  } catch (error) {
    console.error('[Model labels] comparison failed', error);
    return NextResponse.json({ error: 'Comparison failed.' }, { status: 500 });
  }
}

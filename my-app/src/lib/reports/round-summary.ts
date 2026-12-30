/**
 * Pure aggregation for the admin Reports rounds table.
 * One row per round (Video), with event counts, statuses, labelers and flags.
 */

export interface RoundSummaryAssignment {
  id: string;
  labelType: string;
  status: string;
  username: string | null;
  userEmail: string | null;
  updatedAt: Date;
  user: { accountType: string } | null;
  eventCount: number;
}

export interface RoundSummaryVideo {
  id: string;
  title: string;
  round: number;
  boxer1: string;
  boxer2: string;
  fightDate: Date;
  archived: boolean;
  updatedAt: Date;
  assignments: RoundSummaryAssignment[];
}

export interface RoundSummary {
  videoId: string;
  title: string;
  fightTitle: string;
  round: number;
  boxer1: string;
  boxer2: string;
  fightDate: string;
  archived: boolean;
  eventCount: number;
  humanEventCount: number;
  modelEventCount: number;
  flaggedCount: number;
  statuses: string[];
  labelTypes: string[];
  labelers: string[];
  updatedAt: string;
}

/** "Alex Arthur Jr v Jose Aguirre - R1" -> "Alex Arthur Jr v Jose Aguirre" */
export function fightNameFromTitle(title: string): string {
  return title.replace(/\s*-\s*R\d+\s*$/i, '').trim();
}

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

export function summarizeRounds(
  videos: RoundSummaryVideo[],
  flaggedByAssignment: Map<string, number>,
): RoundSummary[] {
  const rows = videos.map((video) => {
    let eventCount = 0;
    let humanEventCount = 0;
    let modelEventCount = 0;
    let flaggedCount = 0;
    let lastUpdated = video.updatedAt;
    const statuses: string[] = [];
    const labelTypes: string[] = [];
    const labelers: string[] = [];

    for (const assignment of video.assignments) {
      const count = assignment.eventCount;
      eventCount += count;
      if (assignment.user?.accountType === 'MODEL') {
        modelEventCount += count;
      } else {
        humanEventCount += count;
      }
      flaggedCount += flaggedByAssignment.get(assignment.id) ?? 0;
      statuses.push(assignment.status);
      labelTypes.push(assignment.labelType);
      labelers.push(assignment.username || assignment.userEmail || 'unknown');
      if (assignment.updatedAt > lastUpdated) lastUpdated = assignment.updatedAt;
    }

    return {
      videoId: video.id,
      title: video.title,
      fightTitle: fightNameFromTitle(video.title) || video.title,
      round: video.round,
      boxer1: video.boxer1,
      boxer2: video.boxer2,
      fightDate: video.fightDate.toISOString().slice(0, 10),
      archived: video.archived,
      eventCount,
      humanEventCount,
      modelEventCount,
      flaggedCount,
      statuses: uniqueSorted(statuses),
      labelTypes: uniqueSorted(labelTypes),
      labelers: uniqueSorted(labelers),
      updatedAt: lastUpdated.toISOString(),
    };
  });

  return rows.sort((a, b) => {
    const fight = a.fightTitle.localeCompare(b.fightTitle, undefined, { sensitivity: 'base' });
    if (fight !== 0) return fight;
    if (a.round !== b.round) return a.round - b.round;
    return a.title.localeCompare(b.title);
  });
}

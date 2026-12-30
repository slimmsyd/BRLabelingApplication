/**
 * Shared shape for the round CSV export and the admin Reports table.
 * The column list and row mapping live here so the UI and CSV cannot drift.
 */
import { exportHand, exportPunchResult, exportTarget } from '@/lib/punch-fields';

export const ROUND_EVENT_COLUMNS = [
  'id',
  'assignmentId',
  'videoId',
  'videoTitle',
  'round',
  'boxer1',
  'boxer2',
  'fightTitle',
  'externalFightTitle',
  'externalRoundId',
  'fps',
  'boxer',
  'punchType',
  'hand',
  'stance',
  'target',
  'punchResult',
  'defenseType',
  'punchQuality',
  'knockdown',
  'landed',
  'cam',
  'visibilityFlags',
  'startTime',
  'endTime',
  'labelType',
  'labeledByEmail',
  'labeledBy',
  'assignmentStatus',
  'createdAt',
  'updatedAt',
] as const;

export type RoundEventColumn = (typeof ROUND_EVENT_COLUMNS)[number];
export type RoundEventRow = Record<RoundEventColumn, unknown>;

/** Human-readable headers for the Reports detail table. */
export const ROUND_EVENT_COLUMN_HEADERS: Record<RoundEventColumn, string> = {
  id: 'ID',
  assignmentId: 'Assignment ID',
  videoId: 'Video ID',
  videoTitle: 'Video Title',
  round: 'Round',
  boxer1: 'Boxer 1',
  boxer2: 'Boxer 2',
  fightTitle: 'Fight Title',
  externalFightTitle: 'External Fight Title',
  externalRoundId: 'External Round ID',
  fps: 'FPS',
  boxer: 'Boxer',
  punchType: 'Punch Type',
  hand: 'Hand',
  stance: 'Stance',
  target: 'Target',
  punchResult: 'Result',
  defenseType: 'Defense',
  punchQuality: 'Quality',
  knockdown: 'Knockdown',
  landed: 'Landed',
  cam: 'Cam',
  visibilityFlags: 'Visibility Flags',
  startTime: 'Start',
  endTime: 'End',
  labelType: 'Label Type',
  labeledByEmail: 'Labeled By Email',
  labeledBy: 'Labeled By',
  assignmentStatus: 'Status',
  createdAt: 'Created',
  updatedAt: 'Updated',
};

export interface RoundEventRecord {
  id: string;
  assignmentId: string;
  startTime: string;
  endTime: string;
  boxer: string;
  punchType: string;
  hand: string;
  stance: string | null;
  target: string;
  punchResult: string | null;
  defenseType: string | null;
  punchQuality: string;
  knockdown: boolean;
  landed: boolean | null;
  cam: string | null;
  visibilityFlags: string[];
  fightTitle: string | null;
  labeledBy: string | null;
  labeledByEmail: string | null;
  createdAt: Date;
  updatedAt: Date;
  assignment: {
    labelType: string;
    status: string;
    username: string | null;
    userEmail: string | null;
    video: {
      id: string;
      title: string;
      round: number;
      boxer1: string;
      boxer2: string;
      externalFightTitle: string | null;
      externalRoundId: string | null;
      fps: number;
    };
  };
}

export function parseTimeToSeconds(timeStr: string | null | undefined): number {
  if (!timeStr) return 0;
  const parts = timeStr.split(':');
  if (parts.length < 2) return 0;
  const mins = parseInt(parts[0]) || 0;
  const rest = parts[1];
  if (!rest) return mins * 60;
  const secParts = rest.split('.');
  const secs = parseInt(secParts[0]) || 0;
  const ms = parseInt(secParts[1] || '0') || 0;
  return mins * 60 + secs + ms / 100;
}

export function buildRoundEventRow(event: RoundEventRecord): RoundEventRow {
  const video = event.assignment.video;
  return {
    id: event.id,
    assignmentId: event.assignmentId,
    videoId: video.id,
    videoTitle: video.title,
    round: video.round,
    boxer1: video.boxer1,
    boxer2: video.boxer2,
    fightTitle: event.fightTitle,
    externalFightTitle: video.externalFightTitle,
    externalRoundId: video.externalRoundId,
    fps: video.fps,
    boxer: event.boxer,
    punchType: event.punchType,
    hand: exportHand(event.hand),
    stance: event.stance,
    target: exportTarget(event.target),
    punchResult: exportPunchResult(event.punchResult, event.landed),
    defenseType: event.defenseType,
    punchQuality: event.punchQuality,
    knockdown: event.knockdown,
    landed: event.landed,
    cam: event.cam,
    visibilityFlags: event.visibilityFlags.join(';'),
    startTime: event.startTime,
    endTime: event.endTime,
    labelType: event.assignment.labelType,
    labeledByEmail: event.labeledByEmail,
    labeledBy: event.assignment.username || event.labeledBy,
    assignmentStatus: event.assignment.status,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
  };
}

export function formatCSVValue(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (typeof val === 'string' && (val.includes(',') || val.includes('"') || val.includes('\n'))) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return String(val);
}

export function generateRoundCsv(rows: RoundEventRow[]): string {
  const header = ROUND_EVENT_COLUMNS.join(',');
  if (rows.length === 0) return header;
  const body = rows
    .map((row) => ROUND_EVENT_COLUMNS.map((col) => formatCSVValue(row[col])).join(','))
    .join('\n');
  return `${header}\n${body}`;
}

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ROUND_EVENT_COLUMNS,
  buildRoundEventRow,
  generateRoundCsv,
  parseTimeToSeconds,
  type RoundEventRecord,
} from './round-events';

const record = (over: Partial<RoundEventRecord> = {}): RoundEventRecord => ({
  id: 'evt1',
  assignmentId: 'asg1',
  startTime: '00:10.50',
  endTime: '00:10.90',
  boxer: 'Alex Arthur Jr',
  punchType: 'Jab',
  hand: 'L',
  stance: 'Orthodox',
  target: 'Head',
  punchResult: 'I',
  defenseType: null,
  punchQuality: '4',
  knockdown: false,
  landed: true,
  cam: 'CAM 1',
  visibilityFlags: ['Full Body', 'Impact'],
  fightTitle: 'Alex Arthur Jr v Jose Aguirre - R1',
  labeledBy: 'user-1',
  labeledByEmail: 'harnake@boxraw.com',
  createdAt: new Date('2026-12-04T12:00:00.000Z'),
  updatedAt: new Date('2026-12-04T12:05:00.000Z'),
  assignment: {
    labelType: 'OFFENSE',
    status: 'REVIEWED',
    username: 'niktambar',
    userEmail: 'harnake@boxraw.com',
    video: {
      id: 'vid1',
      title: 'Alex Arthur Jr v Jose Aguirre - R1',
      round: 1,
      boxer1: 'Alex Arthur Jr',
      boxer2: 'Jose Aguirre',
      externalFightTitle: 'Alex_vs_Jose',
      externalRoundId: 'RD1',
      fps: 30,
    },
  },
  ...over,
});

describe('round events', () => {
  it('keeps the CSV column set stable and in order', () => {
    assert.equal(ROUND_EVENT_COLUMNS.length, 31);
    assert.equal(ROUND_EVENT_COLUMNS[0], 'id');
    assert.equal(ROUND_EVENT_COLUMNS[ROUND_EVENT_COLUMNS.length - 1], 'updatedAt');
  });

  it('maps an event to the CSV row shape', () => {
    const row = buildRoundEventRow(record());
    assert.equal(row.boxer, 'Alex Arthur Jr');
    assert.equal(row.hand, 'L');
    assert.equal(row.target, 'Head');
    assert.equal(row.punchResult, 'I');
    assert.equal(row.visibilityFlags, 'Full Body;Impact');
    assert.equal(row.labeledBy, 'niktambar');
    assert.equal(row.assignmentStatus, 'REVIEWED');
    assert.equal(row.createdAt, '2026-12-04T12:00:00.000Z');
  });

  it('formats CSV cells and escapes commas/quotes', () => {
    const csv = generateRoundCsv([buildRoundEventRow(record({ boxer: 'Quote, "Name"' }))]);
    const [header, body] = csv.split('\n');
    assert.equal(header, ROUND_EVENT_COLUMNS.join(','));
    assert.match(body, /"Quote, ""Name"""/);
  });

  it('parses timestamps to seconds', () => {
    assert.equal(parseTimeToSeconds('00:10.50'), 10.5);
    assert.equal(parseTimeToSeconds('1:05.25'), 65.25);
    assert.equal(parseTimeToSeconds('bad'), 0);
    assert.equal(parseTimeToSeconds(null), 0);
  });
});

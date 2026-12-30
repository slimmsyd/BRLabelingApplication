import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  fightNameFromTitle,
  summarizeRounds,
  type RoundSummaryVideo,
} from './round-summary';

const baseVideo = (over: Partial<RoundSummaryVideo> = {}): RoundSummaryVideo => ({
  id: 'vid1',
  title: 'Alex Arthur Jr v Jose Aguirre - R1',
  round: 1,
  boxer1: 'Alex Arthur Jr',
  boxer2: 'Jose Aguirre',
  fightDate: new Date('2026-11-07T00:00:00.000Z'),
  archived: false,
  updatedAt: new Date('2026-12-04T12:00:00.000Z'),
  assignments: [],
  ...over,
});

const assignment = (over: Partial<RoundSummaryVideo['assignments'][number]> = {}) => ({
  id: 'asg1',
  labelType: 'OFFENSE',
  status: 'REVIEWED',
  username: 'niktambar',
  userEmail: 'harnake@boxraw.com',
  updatedAt: new Date('2026-12-04T12:01:00.000Z'),
  user: { accountType: 'LABELER' },
  eventCount: 10,
  ...over,
});

describe('summarizeRounds', () => {
  it('strips the round suffix to get the fight name', () => {
    assert.equal(
      fightNameFromTitle('Alex Arthur Jr v Jose Aguirre - R12'),
      'Alex Arthur Jr v Jose Aguirre',
    );
  });

  it('counts human vs model events, flags, labelers, statuses and label types', () => {
    const video = baseVideo({
      assignments: [
        assignment({ id: 'a1', eventCount: 12, status: 'REVIEWED' }),
        assignment({
          id: 'a2',
          labelType: 'PUNCH_TAG',
          status: 'SUBMITTED',
          username: 'Modelv18',
          userEmail: 'modelv18@models.boxraw.local',
          user: { accountType: 'MODEL' },
          eventCount: 3,
        }),
      ],
    });
    const flagged = new Map([['a1', 2], ['a2', 1]]);
    const [summary] = summarizeRounds([video], flagged);

    assert.equal(summary.eventCount, 15);
    assert.equal(summary.humanEventCount, 12);
    assert.equal(summary.modelEventCount, 3);
    assert.equal(summary.flaggedCount, 3);
    assert.deepEqual(summary.statuses, ['REVIEWED', 'SUBMITTED']);
    assert.deepEqual(summary.labelTypes, ['OFFENSE', 'PUNCH_TAG']);
    assert.deepEqual(summary.labelers, ['Modelv18', 'niktambar']);
    assert.equal(summary.fightTitle, 'Alex Arthur Jr v Jose Aguirre');
    assert.equal(summary.fightDate, '2026-11-07');
    assert.equal(summary.updatedAt, '2026-12-04T12:01:00.000Z');
  });

  it('returns zeroed counts for an unassigned round', () => {
    const [summary] = summarizeRounds([baseVideo()], new Map());
    assert.equal(summary.eventCount, 0);
    assert.deepEqual(summary.statuses, []);
    assert.deepEqual(summary.labelTypes, []);
    assert.deepEqual(summary.labelers, []);
  });

  it('sorts by fight name then round number', () => {
    const rounds = summarizeRounds(
      [
        baseVideo({ id: 'b2', title: 'Bout B - R2', round: 2, boxer1: 'B' }),
        baseVideo({ id: 'a2', title: 'Bout A - R2', round: 2, boxer1: 'A' }),
        baseVideo({ id: 'a1', title: 'Bout A - R1', round: 1, boxer1: 'A' }),
      ],
      new Map(),
    );
    assert.deepEqual(rounds.map((r) => r.videoId), ['a1', 'a2', 'b2']);
  });
});

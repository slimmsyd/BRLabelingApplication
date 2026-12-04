import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { compareLabels, comparisonCsv, type CompareEvent } from './compare-labels';

const ev = (over: Partial<CompareEvent>): CompareEvent => ({
  startTime: '00:10.00',
  boxer: 'Luke McCormack',
  punchType: 'Jab',
  hand: 'L',
  target: 'Head',
  punchResult: 'I',
  ...over,
});

describe('compareLabels', () => {
  it('agrees within 0.2s and names the differing field', () => {
    const { summary, pairs } = compareLabels(
      [ev({ startTime: '00:10.00' }), ev({ startTime: '00:20.00' })],
      [ev({ startTime: '00:10.15' }), ev({ startTime: '00:20.00', target: 'Body' })],
    );
    assert.deepEqual(summary, {
      totalHuman: 2,
      totalModel: 2,
      agree: 1,
      differs: 1,
      modelMissed: 0,
      modelExtra: 0,
    });
    assert.deepEqual(pairs.find((p) => p.status === 'differs')?.differingFields, ['target']);
  });

  it('separates a punch the model missed from one it invented', () => {
    const { summary } = compareLabels(
      [ev({ startTime: '00:01.00' }), ev({ startTime: '00:09.00' })],
      [ev({ startTime: '00:01.00' }), ev({ startTime: '00:15.00' })],
    );
    assert.equal(summary.agree, 1);
    assert.equal(summary.modelMissed, 1);
    assert.equal(summary.modelExtra, 1);
  });

  it('never matches across boxers', () => {
    const { summary } = compareLabels(
      [ev({})],
      [ev({}), ev({ startTime: '00:30.00', boxer: 'Kay Prospere' })],
    );
    assert.equal(summary.agree, 1);
    assert.equal(summary.modelExtra, 1);
  });

  it('treats a 0.3s gap as unmatched and writes the CSV header', () => {
    const { summary, pairs } = compareLabels([ev({})], [ev({ startTime: '00:10.30' })]);
    assert.equal(summary.modelMissed, 1);
    assert.equal(summary.modelExtra, 1);
    assert.match(comparisonCsv(pairs), /^model,status,boxer,humanStart,modelStart,differingFields/);
  });

  it('writes the model name into the disagreement CSV', () => {
    const { pairs } = compareLabels([ev({})], [ev({ startTime: '00:10.30' })]);
    const labeled = pairs.map((pair) => ({ ...pair, modelLabeler: 'Modelv18' }));
    const csv = comparisonCsv(labeled);
    assert.match(csv, /^model,status,boxer/);
    assert.match(csv, /^Modelv18,modelMissed,/m);
    assert.match(csv, /^Modelv18,modelExtra,/m);
  });
});

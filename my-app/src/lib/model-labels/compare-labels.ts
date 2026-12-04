/**
 * Pair human and model events for one fight and classify each pair.
 * Matching is same boxer + startTime within ±0.2s. Field diffs are separate.
 */

import { parseHand, parseTarget } from '../punch-fields';

export interface CompareEvent {
  startTime: string;
  boxer: string;
  punchType: string;
  hand: string | null;
  target: string | null;
  punchResult: string | null;
}

export type CompareStatus = 'agree' | 'differs' | 'modelMissed' | 'modelExtra';

export interface ComparedPair {
  status: CompareStatus;
  boxer: string;
  humanStart: string | null;
  modelStart: string | null;
  differingFields: string[];
  human: CompareEvent | null;
  model: CompareEvent | null;
  /** Present when the pair comes from a named model assignment (CSV rows). */
  modelLabeler?: string;
}

export interface CompareSummary {
  totalHuman: number;
  totalModel: number;
  agree: number;
  differs: number;
  modelMissed: number;
  modelExtra: number;
}

function clockToSeconds(value: string): number {
  const match = value.trim().match(/^(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?$/);
  if (!match) return Number.NaN;
  const fraction = (match[3] ?? '00').padEnd(2, '0').slice(0, 2);
  return Number(match[1]) * 60 + Number(match[2]) + Number(fraction) / 100;
}

function norm(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function byClock(a: CompareEvent, b: CompareEvent): number {
  return clockToSeconds(a.startTime) - clockToSeconds(b.startTime);
}

function diffFields(human: CompareEvent, model: CompareEvent): string[] {
  const fields: string[] = [];
  if (human.punchType.trim() !== model.punchType.trim()) fields.push('punchType');
  if (parseHand(human.hand) !== parseHand(model.hand)) fields.push('hand');
  if (parseTarget(human.target) !== parseTarget(model.target)) fields.push('target');
  if ((human.punchResult ?? '').trim() !== (model.punchResult ?? '').trim()) fields.push('punchResult');
  return fields;
}

function makePair(
  status: CompareStatus,
  human: CompareEvent | null,
  model: CompareEvent | null,
  differingFields: string[] = [],
): ComparedPair {
  return {
    status,
    boxer: human?.boxer || model?.boxer || '',
    humanStart: human?.startTime ?? null,
    modelStart: model?.startTime ?? null,
    differingFields,
    human,
    model,
  };
}

/**
 * Match human and model events by boxer and startTime within toleranceSeconds.
 * shortcut: greedy two-pointer pairing, upgrade to an optimal assignment if two
 * punches ever land inside the same tolerance window.
 */
export function compareLabels(
  human: CompareEvent[],
  model: CompareEvent[],
  toleranceSeconds = 0.2,
): { summary: CompareSummary; pairs: ComparedPair[] } {
  const boxers = [
    ...new Set([...human.map((e) => norm(e.boxer)), ...model.map((e) => norm(e.boxer))].filter(Boolean)),
  ];
  const pairs: ComparedPair[] = [];

  for (const boxer of boxers) {
    const humanEvents = human.filter((e) => norm(e.boxer) === boxer).sort(byClock);
    const modelEvents = model.filter((e) => norm(e.boxer) === boxer).sort(byClock);
    let j = 0;
    for (const humanEvent of humanEvents) {
      const humanSeconds = clockToSeconds(humanEvent.startTime);
      while (j < modelEvents.length && clockToSeconds(modelEvents[j].startTime) < humanSeconds - toleranceSeconds) {
        pairs.push(makePair('modelExtra', null, modelEvents[j]));
        j += 1;
      }
      const candidate = modelEvents[j];
      if (candidate && Math.abs(clockToSeconds(candidate.startTime) - humanSeconds) <= toleranceSeconds) {
        const differing = diffFields(humanEvent, candidate);
        pairs.push(makePair(differing.length > 0 ? 'differs' : 'agree', humanEvent, candidate, differing));
        j += 1;
      } else {
        pairs.push(makePair('modelMissed', humanEvent, null));
      }
    }
    while (j < modelEvents.length) {
      pairs.push(makePair('modelExtra', null, modelEvents[j]));
      j += 1;
    }
  }

  const summary: CompareSummary = {
    totalHuman: human.length,
    totalModel: model.length,
    agree: pairs.filter((p) => p.status === 'agree').length,
    differs: pairs.filter((p) => p.status === 'differs').length,
    modelMissed: pairs.filter((p) => p.status === 'modelMissed').length,
    modelExtra: pairs.filter((p) => p.status === 'modelExtra').length,
  };
  return { summary, pairs };
}

function csvCell(value: string | null | undefined): string {
  const text = value ?? '';
  if (text.includes(',') || text.includes('"') || text.includes('\n')) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/** One row per disagreement. Agree pairs are omitted. */
export function comparisonCsv(pairs: ComparedPair[]): string {
  const header =
    'model,status,boxer,humanStart,modelStart,differingFields,humanPunchType,modelPunchType,humanHand,modelHand,humanTarget,modelTarget,humanPunchResult,modelPunchResult';
  const rows = pairs
    .filter((pair) => pair.status !== 'agree')
    .map((pair) =>
      [
        pair.modelLabeler ?? '',
        pair.status,
        pair.boxer,
        pair.humanStart,
        pair.modelStart,
        pair.differingFields.join(';'),
        pair.human?.punchType,
        pair.model?.punchType,
        pair.human?.hand,
        pair.model?.hand,
        pair.human?.target,
        pair.model?.target,
        pair.human?.punchResult,
        pair.model?.punchResult,
      ]
        .map((cell) => csvCell(cell == null ? '' : String(cell)))
        .join(','),
    );
  return [header, ...rows].join('\n');
}

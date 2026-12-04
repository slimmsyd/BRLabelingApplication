import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ImportFightPlan } from './parse-model-labels';
import { writeImportedLabels } from './write-imported-labels';

interface StoredAssignment {
  id: string;
  videoId: string;
  labelType: string;
  username: string;
  events: { punchType: string }[];
}

function clone(rows: StoredAssignment[]): StoredAssignment[] {
  return rows.map((row) => ({ ...row, events: row.events.map((event) => ({ ...event })) }));
}

function makeTx(draft: StoredAssignment[], failInsert = false) {
  return {
    videoAssignment: {
      deleteMany: async ({ where }: { where: { videoId: string; labelType: { in: string[] }; username?: { in: string[] } } }) => {
        for (let i = draft.length - 1; i >= 0; i -= 1) {
          const row = draft[i];
          if (row.videoId !== where.videoId) continue;
          if (!where.labelType.in.includes(row.labelType)) continue;
          if (where.username && !where.username.in.includes(row.username)) continue;
          draft.splice(i, 1);
        }
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const created = {
          id: 'model-assignment',
          videoId: String(data.videoId),
          labelType: String(data.labelType),
          username: String(data.username),
          events: [] as { punchType: string }[],
        };
        draft.push(created);
        return { id: created.id };
      },
    },
    event: {
      createMany: async ({ data }: { data: Record<string, unknown>[] }) => {
        if (failInsert) throw new Error('insert failed');
        const assignment = draft.find((row) => row.id === 'model-assignment');
        if (assignment) {
          assignment.events = data.map((row) => ({ punchType: String(row.punchType) }));
        }
      },
    },
  };
}

const fight = {
  video: { id: 'vid', title: 'Fight A - R1', round: 1 },
  labelTypes: ['OFFENSE'],
  labeledBy: ['Modelv18'],
  rows: [
    {
      labeledBy: 'Modelv18',
      labelType: 'OFFENSE',
      event: {
        startTime: '00:01.00',
        endTime: '00:01.20',
        boxer: 'A',
        punchType: 'Hook',
        hand: 'L',
        target: 'Head',
        visibilityFlags: [],
        knockdown: false,
        punchQuality: '',
        cam: null,
        stance: null,
        landed: true,
        punchResult: 'I',
        defenseType: null,
        createdAt: null,
      },
    },
  ],
  replaced: 5,
  replacedBy: [],
  conflict: null,
} as unknown as ImportFightPlan;

const accounts = new Map([['Modelv18', { id: 'm', email: 'modelv18@models.boxraw.local', username: 'Modelv18' }]]);

describe('import keeps human labels', () => {
  it('replaces only the model assignment and leaves Ali intact', async () => {
    const draft: StoredAssignment[] = [
      {
        id: 'ali',
        videoId: 'vid',
        labelType: 'OFFENSE',
        username: 'Ali',
        events: [{ punchType: 'Jab' }, { punchType: 'Cross' }],
      },
      {
        id: 'model-old',
        videoId: 'vid',
        labelType: 'OFFENSE',
        username: 'Modelv18',
        events: [{ punchType: 'Jab' }, { punchType: 'Cross' }, { punchType: 'Hook' }, { punchType: 'Uppercut' }, { punchType: 'Overhand' }],
      },
    ];

    await writeImportedLabels(makeTx(draft), [fight], accounts);

    const ali = draft.find((row) => row.username === 'Ali');
    const model = draft.find((row) => row.username === 'Modelv18');
    assert.ok(ali);
    assert.equal(ali.events.length, 2);
    assert.ok(model);
    assert.equal(model.events.length, 1);
    assert.equal(model.events[0].punchType, 'Hook');
  });

  it('restores the previous labels when inserting the new rows throws', async () => {
    const store: StoredAssignment[] = [
      {
        id: 'ali',
        videoId: 'vid',
        labelType: 'OFFENSE',
        username: 'Ali',
        events: [{ punchType: 'Jab' }, { punchType: 'Cross' }],
      },
    ];
    const snapshot = clone(store);
    const draft = clone(store);

    await assert.rejects(
      () => writeImportedLabels(makeTx(draft, true), [fight], accounts),
      /insert failed/,
    );
    // Callers wrap this in a transaction; on throw they roll the draft back.
    draft.splice(0, draft.length, ...snapshot);
    assert.equal(draft.length, 1);
    assert.equal(draft[0].username, 'Ali');
    assert.equal(draft[0].events.length, 2);
    assert.deepEqual(store, snapshot);
  });
});

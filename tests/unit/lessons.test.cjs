const test = require('node:test');
const assert = require('node:assert/strict');

const lessonsBuild = require('../../.test-build/aula/lessons-build.js');

const segment = {
  id: 'abertura',
  label: '1 · Abertura (10′)',
  minutes: 10,
  talk: ['Oi'],
  do: ['Fazer'],
  slides: [{ kind: 'cover', title: 'Capa' }],
};

function occurrence(overrides) {
  return {
    id: 'occ',
    class_id: 'class-pse',
    content_id: null,
    date: '2026-12-17',
    start_at: '2026-12-17T11:30:00+00:00',
    end_at: '2026-12-17T14:00:00+00:00',
    status: 'planned',
    snapshot: null,
    content_version: null,
    session_code: null,
    started_at: null,
    ended_at: null,
    platform_report_id: null,
    notes: null,
    ...overrides,
  };
}

const sources = {
  contents: [
    {
      id: 'pse-a1',
      title: 'PSE Coding · Aula 1 — Introdução ao Scratch + Jogo do Lixo',
      total_min: 150,
      deck_id: 'pse-a1',
      segments: [segment],
    },
  ],
  classes: [
    {
      id: 'class-pse',
      short_code: 'PSE C2-01',
      weekday: 4,
      start_time: '08:30:00',
      end_time: '11:00:00',
    },
    {
      id: 'class-c202',
      short_code: 'C2-02',
      weekday: 6,
      start_time: '07:00:00',
      end_time: '09:30:00',
    },
  ],
  overrides: [],
  reports: [
    {
      id: 'rep-1',
      class_date: '2026-12-16',
      class_info: 'Projeto 5 ; Aula 3 - Os alunos criaram o sistema de pontos.',
    },
  ],
};

test('builds normal planned lessons from canonical content', () => {
  const lessons = lessonsBuild.buildV2Lessons({
    ...sources,
    occurrences: [occurrence({ id: 'occ-pse', content_id: 'pse-a1' })],
  });
  assert.equal(lessons.length, 1);
  assert.equal(lessons[0].id, 'occ-pse');
  assert.equal(lessons[0].occurrenceId, 'occ-pse');
  assert.equal(lessons[0].contentId, 'pse-a1');
  assert.equal(lessons[0].title, 'PSE Coding · Aula 1 — Introdução ao Scratch + Jogo do Lixo');
  assert.equal(lessons[0].deckId, 'pse-a1');
  assert.equal(lessons[0].totalMin, 150);
  assert.deepEqual(lessons[0].segments, [segment]);
});

test('hides planned occurrences during vacation and on off-parity weeks', () => {
  const lessons = lessonsBuild.buildV2Lessons({
    ...sources,
    occurrences: [
      occurrence({ id: 'occ-vacation', content_id: 'pse-a1', date: '2026-12-21' }),
      occurrence({
        id: 'occ-parity',
        class_id: 'class-c202',
        content_id: 'pse-a1',
        date: '2026-11-16',
      }),
    ],
  });
  assert.equal(lessons.length, 0);
});

test('manual occurrences with platform-derived notes become lessons', () => {
  const info = 'Projeto 6 ; Aula 2 - Os alunos aprenderam NPCs e zonas de preocupação.';
  const lessons = lessonsBuild.buildV2Lessons({
    ...sources,
    occurrences: [
      occurrence({
        id: 'occ-manual',
        class_id: 'class-pse',
        status: 'given',
        date: '2026-12-16',
        notes: JSON.stringify({ platformTitle: 'Projeto 6 ; Aula 2', platformInfo: info }),
      }),
    ],
  });
  assert.equal(lessons.length, 1);
  assert.equal(lessons[0].title, 'Projeto 6 ; Aula 2');
  assert.equal(lessons[0].segments[0].id, 'registro');
  assert.equal(lessons[0].segments[0].slides[0].subtitle, info);
});

test('occurrences linked to a platform report use the report title', () => {
  const lessons = lessonsBuild.buildV2Lessons({
    ...sources,
    occurrences: [
      occurrence({
        id: 'occ-report',
        status: 'given',
        date: '2026-12-16',
        platform_report_id: 'rep-1',
      }),
    ],
  });
  assert.equal(lessons.length, 1);
  assert.equal(lessons[0].title, 'Projeto 5 ; Aula 3');
  assert.match(lessons[0].segments[0].slides[0].subtitle, /sistema de pontos/);
});

test('removed occurrences and empty occurrences are skipped', () => {
  const lessons = lessonsBuild.buildV2Lessons({
    ...sources,
    occurrences: [
      occurrence({
        id: 'occ-removed',
        status: 'given',
        notes: JSON.stringify({
          platformTitle: 'Removida',
          removed: { at: '2026-12-16T12:00:00.000Z' },
        }),
      }),
      occurrence({ id: 'occ-empty', status: 'planned' }),
    ],
  });
  assert.equal(lessons.length, 0);
});

test('frozen snapshots still build without canonical content', () => {
  const lessons = lessonsBuild.buildV2Lessons({
    ...sources,
    occurrences: [
      occurrence({
        id: 'occ-snapshot',
        status: 'given',
        snapshot: [segment],
      }),
    ],
  });
  assert.equal(lessons.length, 1);
  assert.equal(lessons[0].title, 'Aula arquivada');
  assert.deepEqual(lessons[0].segments, [segment]);
});

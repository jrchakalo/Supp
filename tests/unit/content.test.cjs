const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const resolve = require('../../.test-build/content/resolve.js');
const validate = require('../../.test-build/content/validate.js');
const decks = require('../../.test-build/passaporte-decks.js');

const block = (id) => ({
  id,
  label: id,
  minutes: 10,
  talk: [],
  do: [],
  slides: [{ kind: 'big', lines: [id] }],
});

test('snapshot wins over every override', () => {
  const segments = resolve.resolveSegments({
    snapshot: [block('snapshot')],
    content: [block('content')],
    classOverride: { segments: [block('class')] },
    occurrenceOverride: { segments: [block('occurrence')] },
  });
  assert.deepEqual(
    segments.map((item) => item.id),
    ['snapshot']
  );
});

test('occurrence override wins over class override and content', () => {
  const segments = resolve.resolveSegments({
    snapshot: null,
    content: [block('content')],
    classOverride: { segments: [block('class')] },
    occurrenceOverride: { segments: [block('occurrence')] },
  });
  assert.equal(segments[0].id, 'occurrence');
});

test('class override wins over canonical content', () => {
  const segments = resolve.resolveSegments({
    snapshot: null,
    content: [block('content')],
    classOverride: { segments: [block('class')] },
  });
  assert.equal(segments[0].id, 'class');
});

test('falls back to canonical content and metadata', () => {
  const content = [block('content')];
  assert.equal(resolve.resolveSegments({ snapshot: null, content })[0].id, 'content');
  assert.equal(resolve.resolveTitle('Canônica'), 'Canônica');
  assert.equal(resolve.resolveTotalMin(150), 150);
  assert.equal(
    resolve.resolveTitle('Canônica', { title: 'Turma' }, { title: 'Classe' }),
    'Turma'
  );
});

test('validateSegments rejects malformed and oversized payloads', () => {
  assert.equal(validate.validateSegments([]).ok, false);
  assert.equal(validate.validateSegments([{ label: 'sem id' }]).ok, false);
  assert.equal(validate.validateSegments([{ id: 'ok' }]).ok, true);
  assert.equal(
    validate.validateSegments([{ id: 'x', huge: 'a'.repeat(250_000) }]).ok,
    false
  );
});

test('Scratch code slides use only real PT-BR blocks', () => {
  const dir = path.join(__dirname, '..', '..', 'projetos-pasaporte', 'lessons');
  if (!fs.existsSync(dir)) return;
  const banned = [
    /quando este sprite/i,
    /mude \[[^\]]+\] em /i,
    /defina \[[^\]]+\] para /i,
    /mude o tamanho em/i,
    /mude o efeito .* em /i,
    /espere \S+ segundos/i,
    /\bjuntar\b/i,
  ];
  for (const file of fs.readdirSync(dir).filter((name) => name.endsWith('.json'))) {
    const lesson = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    for (const segment of lesson.segments || []) {
      for (const slide of segment.slides || []) {
        if (slide.kind !== 'code' || typeof slide.code !== 'string') continue;
        for (const pattern of banned) {
          assert.ok(
            !pattern.test(slide.code),
            `${file} ${segment.id}/${slide.id}: bloco inexistente (${pattern})`
          );
        }
      }
    }
  }
});

test('Roblox and App Inventor code avoids the known breakages', () => {
  const dir = path.join(__dirname, '..', '..', 'projetos-pasaporte', 'lessons');
  if (!fs.existsSync(dir)) return;
  const banned = [
    /character:Destroy\(\)/,
    /WaitForChild\("Trofeu"\)/,
    /abrir outra tela[^\n]*"Screen1"/,
  ];
  for (const file of fs.readdirSync(dir).filter((name) => name.endsWith('.json'))) {
    const lesson = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    for (const segment of lesson.segments || []) {
      for (const slide of segment.slides || []) {
        if (slide.kind !== 'code' || typeof slide.code !== 'string') continue;
        for (const pattern of banned) {
          assert.ok(
            !pattern.test(slide.code),
            `${file} ${segment.id}/${slide.id}: padrão proibido (${pattern})`
          );
        }
      }
    }
  }
});

test('PSE extras announce an existing deck for Aula 3 and Aula 4', () => {
  for (const id of ['pse-a3', 'pse-a4', 'pse-c1-a3', 'pse-c1-a4']) {
    assert.ok(decks.PASSAPORTE_DECKS[id], `missing deck ${id}`);
    assert.equal(decks.PASSAPORTE_DECKS[id].id, id);
  }
});

test('English and Info decks carry a Portuguese translation for every question', () => {
  for (const id of ['teens-a1', 'teens-a2', 'ib-m1-a1', 'ib-m1-a2', 'ib-word-1', 'ib-word-2']) {
    const deck = decks.PASSAPORTE_DECKS[id];
    assert.ok(deck, `missing deck ${id}`);
    for (const question of deck.questions) {
      assert.ok(question.textPt, `${id}/${question.id} missing textPt`);
      assert.ok(
        Array.isArray(question.optionsPt) &&
          question.optionsPt.length === question.options.length,
        `${id}/${question.id} optionsPt out of sync`
      );
    }
  }
});

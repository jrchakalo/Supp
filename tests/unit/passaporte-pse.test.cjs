const test = require('node:test');
const assert = require('node:assert/strict');

const { pseLessonLabel } = require('../../.test-build/passaporte/pse.js');

test('PSE so tem Aula 1 e Aula 2 no relatorio', () => {
  assert.equal(pseLessonLabel(1), 1);
  assert.equal(pseLessonLabel(2), 2);
});

test('nao inventa aula 3 ou 4 no texto do relatorio', () => {
  assert.equal(pseLessonLabel(3), 2);
  assert.equal(pseLessonLabel(7), 2);
  assert.equal(pseLessonLabel(0), 1);
  assert.equal(pseLessonLabel(Number.NaN), 1);
});

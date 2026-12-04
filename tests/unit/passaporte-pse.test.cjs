const test = require('node:test');
const assert = require('node:assert/strict');

const { pseLessonLabel } = require('../../.test-build/passaporte/pse.js');

test('PSE regular mantem Aula 1 e Aula 2', () => {
  assert.equal(pseLessonLabel(1), 1);
  assert.equal(pseLessonLabel(2), 2);
});

test('PSE extra usa Aula 3 e Aula 4, sem inventar Aula 5', () => {
  assert.equal(pseLessonLabel(3), 3);
  assert.equal(pseLessonLabel(4), 4);
  assert.equal(pseLessonLabel(7), 4);
  assert.equal(pseLessonLabel(0), 1);
  assert.equal(pseLessonLabel(Number.NaN), 1);
});

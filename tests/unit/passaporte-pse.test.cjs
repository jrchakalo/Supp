const test = require('node:test');
const assert = require('node:assert/strict');

const { pseUnitNumber } = require('../../.test-build/passaporte/pse.js');

test('PSE segue o numero da aula do conteudo (A1 -> 1, A2 -> 2)', () => {
  assert.equal(pseUnitNumber(1, 7), 1);
  assert.equal(pseUnitNumber(2, 7), 2);
});

test('limita ao tamanho do livro e nunca cai abaixo da aula 1', () => {
  assert.equal(pseUnitNumber(9, 7), 7);
  assert.equal(pseUnitNumber(0, 7), 1);
  assert.equal(pseUnitNumber(-2, 7), 1);
  assert.equal(pseUnitNumber(Number.NaN, 7), 1);
  assert.equal(pseUnitNumber(3, 0), 1);
});

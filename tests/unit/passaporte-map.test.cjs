const test = require('node:test');
const assert = require('node:assert/strict');

const map = require('../../.test-build/passaporte/map.js');

test('aula sem aluno vira no_students quando a abertura do relatorio diz isso', () => {
  assert.equal(map.reportStatus('PSE Aula 1 - Nenhum aluno compareceu.'), 'no_students');
  assert.equal(
    map.reportStatus('Nenhum aluno compareceu. Foi dada aula para uma aluna de outra turma.'),
    'no_students'
  );
  assert.equal(map.reportStatus('Projeto 5 ; Aula 2 - Sem alunos.'), 'no_students');
  assert.equal(map.reportStatus('PSE Teens - Aula 1: Os alunos não compareceram.'), 'no_students');
  assert.equal(map.reportStatus('Os alunos estavam ausentes.'), 'no_students');
  assert.equal(map.reportStatus('Ninguém compareceu.'), 'no_students');
});

test('aula com aluno permanece given', () => {
  assert.equal(
    map.reportStatus('Projeto 5 ; Aula 3 - Os alunos entenderam o porquê do projeto.'),
    'given'
  );
  assert.equal(map.reportStatus(''), 'given');
  assert.equal(map.reportStatus(null), 'given');
});

test('frase de turma vazia no fim nao derruba uma aula que teve alunos', () => {
  assert.equal(
    map.reportStatus(
      'Projeto 5 ; Aula 6 - Os alunos testaram o próprio jogo e classificaram o que travou em bug, confusão ou sugestão. Em sala, jogaram do começo ao fim, anotaram três problemas e corrigiram os dois que mais atrapalhavam. Nenhum aluno compareceu.'
    ),
    'given'
  );
});

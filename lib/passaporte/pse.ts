/**
 * O PSE tem só duas aulas no Supp: Aula 1 e Aula 2. O relatório diz sempre 1 ou
 * 2, conforme a aula dada — mesmo que a plataforma esteja em outra unidade.
 * Na plataforma, o unit avança sozinho para a próxima unidade disponível.
 */
export function pseLessonLabel(contentLesson: number): 1 | 2 {
  const lesson = Math.trunc(contentLesson) || 1;
  return Math.max(1, Math.min(lesson, 2)) as 1 | 2;
}

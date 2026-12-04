/**
 * O PSE regular segue Aula 1 → 2 → 3 → 4. Todas são coringa: podem ser dadas
 * fora de ordem e não dependem do projeto anterior. Se a turma faltar toda, o
 * professor pode voltar à Aula 1. Na plataforma, o unit avança sozinho para a
 * próxima unidade disponível.
 */
export function pseLessonLabel(contentLesson: number): 1 | 2 | 3 | 4 {
  const lesson = Math.trunc(contentLesson) || 1;
  return Math.max(1, Math.min(lesson, 4)) as 1 | 2 | 3 | 4;
}

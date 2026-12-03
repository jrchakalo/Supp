/**
 * O PSE regular tem Aula 1 e Aula 2. A Aula 3 é extra/emergencial e só entra
 * quando o professor manda; o relatório dela diz "Aula 3". Na plataforma, o
 * unit avança sozinho para a próxima unidade disponível.
 */
export function pseLessonLabel(contentLesson: number): 1 | 2 | 3 {
  const lesson = Math.trunc(contentLesson) || 1;
  return Math.max(1, Math.min(lesson, 3)) as 1 | 2 | 3;
}

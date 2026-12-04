/**
 * O PSE regular tem Aula 1 e Aula 2. As Aulas 3 e 4 são extras/emergenciais e
 * só entram quando o professor manda; o relatório delas diz "Aula 3" e
 * "Aula 4". Na plataforma, o unit avança sozinho para a próxima unidade.
 */
export function pseLessonLabel(contentLesson: number): 1 | 2 | 3 | 4 {
  const lesson = Math.trunc(contentLesson) || 1;
  return Math.max(1, Math.min(lesson, 4)) as 1 | 2 | 3 | 4;
}

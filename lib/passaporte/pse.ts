/**
 * PSE tem 2 aulas em looping (A1 → A2 → A1) e uma aula `no_students` repete a
 * mesma. O unit da plataforma acompanha o conteúdo da ocorrência — não avança
 * a cada relatório salvo.
 */
export function pseUnitNumber(contentLesson: number, unitCount: number): number {
  const total = Math.max(1, Math.trunc(unitCount) || 1);
  const lesson = Math.trunc(contentLesson) || 1;
  return Math.max(1, Math.min(lesson, total));
}

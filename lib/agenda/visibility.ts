/**
 * Agenda visibility rules kept pure so they can be unit tested without Supabase.
 */

/** Today's calendar date (yyyy-mm-dd) in America/Sao_Paulo. */
export function todayInSaoPaulo(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * A classless occurrence is a lesson opened straight from the library. Its past
 * leftovers (the teacher switched lessons on the same day) are not scheduled
 * classes, so they must not keep showing up as ghost lessons in the agenda.
 */
export function isStaleClasslessOccurrence(
  classId: string | null | undefined,
  date: string,
  today: string
): boolean {
  return !classId && date < today;
}

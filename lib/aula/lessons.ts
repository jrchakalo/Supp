import type { Lesson } from '../passaporte-lessons';

/**
 * Loads the institution's lessons for the cockpit.
 *
 * The lesson builder needs `pp_occurrences.notes` and `pp_reports`, which are
 * server-only columns (the anon key cannot select them). Calling Supabase
 * directly from the browser failed the whole occurrences query and left the
 * agenda with no openable lessons, so the cockpit asks this authenticated
 * route instead. The response contains only the resolved lessons.
 */
export async function fetchLessons(): Promise<Lesson[]> {
  try {
    const response = await fetch('/api/aula/lessons', { cache: 'no-store' });
    if (!response.ok) return [];
    const payload = (await response.json()) as { lessons?: unknown };
    return Array.isArray(payload.lessons) ? (payload.lessons as Lesson[]) : [];
  } catch {
    return [];
  }
}

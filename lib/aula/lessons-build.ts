import type { Lesson, Segment } from '../passaporte-lessons';
import { resolveSegments, resolveTitle, resolveTotalMin } from '../content/resolve';
import { classOccursOn } from '../agenda/calendar';
import { holidayFor } from '../agenda/holidays';
import { vacationFor } from '../agenda/vacations';
import { isRemovedOccurrence } from '../agenda/removed';

/**
 * Pure builder for the v2 lesson list. The server route reads notes and
 * platform reports with the service role and passes them here; the browser
 * only receives the resolved lessons (never `notes`).
 */

const WEEKDAYS = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
];

export type OccurrenceRow = {
  id: string;
  class_id: string | null;
  content_id: string | null;
  date: string;
  start_at: string;
  end_at: string;
  status: string;
  snapshot: Segment[] | null;
  content_version: number | null;
  session_code: string | null;
  started_at: string | null;
  ended_at: string | null;
  platform_report_id: string | null;
  notes: string | null;
};

export type ContentRow = {
  id: string;
  title: string;
  total_min: number | null;
  deck_id: string | null;
  segments: Segment[];
};

export type ClassRow = {
  id: string;
  short_code: string;
  weekday: number;
  start_time: string;
  end_time: string;
};

export type OverrideRow = {
  content_id: string;
  scope: 'global' | 'class' | 'occurrence';
  scope_id: string | null;
  patch: {
    segments?: Segment[];
    title?: string;
    totalMin?: number | null;
  } | null;
};

export type ReportRow = {
  id: string;
  class_date: string;
  class_info: string;
};

export type V2LessonSources = {
  occurrences: OccurrenceRow[];
  contents: ContentRow[];
  classes: ClassRow[];
  overrides: OverrideRow[];
  reports: ReportRow[];
};

function lessonMinutes(startAt: string, endAt: string): number {
  const start = new Date(startAt).getTime();
  const end = new Date(endAt).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
  return Math.round((end - start) / 60_000);
}

function localHm(iso: string): string {
  const date = new Date(iso);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** "Projeto 6 ; Aula 2 - Os alunos..." -> "Projeto 6 ; Aula 2" */
function reportTitle(classInfo: string): string {
  const match = classInfo.match(/^(.{1,80}?)(?:\s[-–—:]\s|$)/);
  return (match?.[1] ?? classInfo).trim().slice(0, 80);
}

function platformNotes(raw: string | null): { platformTitle?: string; platformInfo?: string } | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { platformTitle?: unknown; platformInfo?: unknown };
    const platformTitle = typeof parsed.platformTitle === 'string' ? parsed.platformTitle : undefined;
    const platformInfo = typeof parsed.platformInfo === 'string' ? parsed.platformInfo : undefined;
    return platformTitle || platformInfo ? { platformTitle, platformInfo } : null;
  } catch {
    return null;
  }
}

function formatTurma(occurrence: OccurrenceRow, classroom?: ClassRow): string {
  if (!classroom) return `Avulsa · ${localHm(occurrence.start_at)}–${localHm(occurrence.end_at)}`;
  return `${classroom.short_code} · ${WEEKDAYS[classroom.weekday] ?? ''} ${classroom.start_time.slice(0, 5)}–${classroom.end_time.slice(0, 5)}`;
}

export function buildV2Lessons({
  occurrences,
  contents,
  classes,
  overrides,
  reports,
}: V2LessonSources): Lesson[] {
  if (occurrences.length === 0 || contents.length === 0) return [];

  const contentById = new Map(contents.map((row) => [row.id, row]));
  const classById = new Map(classes.map((row) => [row.id, row]));
  const reportById = new Map(reports.map((row) => [row.id, row]));
  const classOverride = new Map<string, OverrideRow>();
  const occurrenceOverride = new Map<string, OverrideRow>();
  for (const row of overrides) {
    if (row.scope === 'class' && row.scope_id) {
      classOverride.set(`${row.content_id}:${row.scope_id}`, row);
    }
    if (row.scope === 'occurrence' && row.scope_id) {
      occurrenceOverride.set(`${row.content_id}:${row.scope_id}`, row);
    }
  }

  const lessons: Lesson[] = [];
  for (const occurrence of occurrences) {
    if (isRemovedOccurrence(occurrence.notes)) continue;
    const content = occurrence.content_id ? contentById.get(occurrence.content_id) : undefined;
    const frozenSegments = Array.isArray(occurrence.snapshot) ? occurrence.snapshot : null;
    const report = occurrence.platform_report_id
      ? reportById.get(occurrence.platform_report_id)
      : undefined;
    const notes = platformNotes(occurrence.notes);
    if (!frozenSegments && !content && !report && !notes?.platformTitle) continue;
    const classroom = occurrence.class_id ? classById.get(occurrence.class_id) : undefined;
    if (
      (occurrence.status === 'planned' || occurrence.status === 'unplanned') &&
      (holidayFor(occurrence.date) || vacationFor(occurrence.date))
    ) {
      continue;
    }
    if (
      classroom &&
      (occurrence.status === 'planned' || occurrence.status === 'unplanned') &&
      !classOccursOn(classroom.short_code, occurrence.date)
    ) {
      continue;
    }
    const platformInfo = report?.class_info ?? notes?.platformInfo ?? '';
    const syntheticSegments: Segment[] | null =
      !frozenSegments && !content && (report || notes?.platformTitle)
        ? [
            {
              id: 'registro',
              label: 'Aula registrada na plataforma',
              minutes: lessonMinutes(occurrence.start_at, occurrence.end_at),
              talk: [],
              do: [],
              slides: [
                {
                  kind: 'cover',
                  title: 'Aula registrada na plataforma',
                  subtitle: platformInfo.slice(0, 220),
                },
              ],
            },
          ]
        : null;
    const override = frozenSegments
      ? undefined
      : occurrenceOverride.get(`${occurrence.content_id}:${occurrence.id}`) ??
        (occurrence.class_id
          ? classOverride.get(`${occurrence.content_id}:${occurrence.class_id}`)
          : undefined);
    const classPatch = occurrence.class_id
      ? classOverride.get(`${occurrence.content_id}:${occurrence.class_id}`)?.patch
      : undefined;
    const patch = override?.patch;
    const segments = resolveSegments({
      snapshot: frozenSegments,
      content: content?.segments ?? syntheticSegments ?? [],
      classOverride: classPatch,
      occurrenceOverride: patch,
    });
    const contentTotal =
      content?.total_min ?? lessonMinutes(occurrence.start_at, occurrence.end_at);

    lessons.push({
      id: occurrence.id,
      occurrenceId: occurrence.id,
      classId: occurrence.class_id,
      contentId: content?.id ?? '',
      status: occurrence.status,
      sessionCode: occurrence.session_code,
      classCode: classroom?.short_code ?? null,
      deckId: content?.deck_id ?? '',
      title: resolveTitle(
        content?.title ??
          (report ? reportTitle(report.class_info) : notes?.platformTitle) ??
          'Aula arquivada',
        patch,
        classPatch
      ),
      turma: formatTurma(occurrence, classroom),
      date: occurrence.date,
      totalMin: resolveTotalMin(contentTotal, patch, classPatch),
      segments,
    });
  }

  return lessons;
}

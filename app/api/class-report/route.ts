import { NextRequest, NextResponse } from 'next/server';
import { adminPatch, adminSelect } from '@/lib/supabase/admin';
import { isProfessorRequest } from '@/lib/auth/session';
import {
  composeClassReport,
  isValidTemplate,
  normalizeAttendance,
  normalizeStudentIds,
  normalizeStudents,
  readStoredClassReport,
} from '@/lib/aula/class-report';
import { isRemovedOccurrence } from '@/lib/agenda/removed';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type OccurrenceRow = {
  id: string;
  status: string;
  notes: string | null;
};

/** Keeps the audit trail and legacy notes while replacing only the report. */
function mergeNotes(notes: string | null, classReport: unknown): string {
  let base: Record<string, unknown> = {};
  if (notes) {
    try {
      const parsed: unknown = JSON.parse(notes);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        base = parsed as Record<string, unknown>;
      } else {
        base = { legacyNotes: notes };
      }
    } catch {
      base = { legacyNotes: notes };
    }
  }
  return JSON.stringify({ ...base, classReport });
}

export async function GET(request: NextRequest) {
  if (!(await isProfessorRequest())) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const occurrenceId = request.nextUrl.searchParams.get('occurrenceId')?.trim() ?? '';
  if (!occurrenceId) {
    return NextResponse.json({ error: 'Aula não informada.' }, { status: 400 });
  }
  try {
    const [occurrence] = await adminSelect<OccurrenceRow[]>(
      `pp_occurrences?select=id,status,notes&id=eq.${encodeURIComponent(occurrenceId)}&limit=1`
    );
    if (!occurrence) {
      return NextResponse.json({ error: 'Aula não encontrada.' }, { status: 404 });
    }
    if (isRemovedOccurrence(occurrence.notes)) {
      return NextResponse.json({ error: 'Aula removida da agenda.' }, { status: 410 });
    }
    return NextResponse.json({
      report: readStoredClassReport(occurrence.notes),
      status: occurrence.status,
    });
  } catch {
    return NextResponse.json({ error: 'internal' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!(await isProfessorRequest())) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    occurrenceId?: unknown;
    template?: unknown;
    present?: unknown;
    presentStudentIds?: unknown;
    students?: unknown;
    goodPerformance?: unknown;
    /** Texto editado pelo professor (opcional; substitui o composto). */
    text?: unknown;
    /** "com" ou "sem" livro didático nesta aula. */
    material?: unknown;
  } | null;

  const occurrenceId = typeof body?.occurrenceId === 'string' ? body.occurrenceId.trim() : '';
  const template = body?.template;
  const students = normalizeStudents(body?.students);
  const present = students.length
    ? students.filter((student) => student.present).map((student) => student.name)
    : normalizeAttendance(body?.present);
  const presentStudentIds = students.length
    ? students.filter((student) => student.present && student.id).map((student) => student.id)
    : normalizeStudentIds(body?.presentStudentIds);
  const goodPerformance = body?.goodPerformance === true;

  if (!occurrenceId || !isValidTemplate(template)) {
    return NextResponse.json({ error: 'Dados do relatório inválidos.' }, { status: 400 });
  }

  try {
    const [occurrence] = await adminSelect<OccurrenceRow[]>(
      `pp_occurrences?select=id,status,notes&id=eq.${encodeURIComponent(occurrenceId)}&limit=1`
    );
    if (!occurrence) {
      return NextResponse.json({ error: 'Aula não encontrada.' }, { status: 404 });
    }
    if (isRemovedOccurrence(occurrence.notes)) {
      return NextResponse.json({ error: 'Aula removida da agenda.' }, { status: 410 });
    }
    if (occurrence.status === 'cancelled') {
      return NextResponse.json({ error: 'Aula cancelada: não gera relatório.' }, { status: 409 });
    }

    const composed = composeClassReport({ template, present, goodPerformance });
    /* O professor pode ajustar o texto antes de salvar (ex.: citar o que a turma
       fez de diferente). O texto editado tem prioridade sobre o composto. */
    const edited = typeof body?.text === 'string' ? body.text.trim().slice(0, 2000) : '';
    const text = edited.length >= 10 ? edited : composed;
    const material = body?.material === 'sem' ? 'sem' : 'com';
    const classReport = {
      text,
      present,
      presentStudentIds,
      students,
      goodPerformance,
      material,
      at: new Date().toISOString(),
    };
    const status = present.length === 0 ? 'no_students' : 'given';

    await adminPatch('pp_occurrences', `id=eq.${encodeURIComponent(occurrence.id)}`, {
      notes: mergeNotes(occurrence.notes, classReport),
      status,
      updated_at: new Date().toISOString(),
    });

    return NextResponse.json({ ok: true, text, status });
  } catch {
    return NextResponse.json({ error: 'internal' }, { status: 500 });
  }
}

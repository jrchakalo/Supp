import { NextRequest, NextResponse } from 'next/server';
import { adminSelect } from '@/lib/supabase/admin';
import { isProfessorRequest } from '@/lib/auth/session';
import { normalizeStudents } from '@/lib/aula/class-report';
import { isRemovedOccurrence } from '@/lib/agenda/removed';
import { pseLessonLabel } from '@/lib/passaporte/pse';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type OccurrenceRow = {
  id: string;
  class_id: string | null;
  content_id: string | null;
  date: string;
  start_at: string;
  end_at: string;
  notes: string | null;
};
type ClassRow = {
  id: string;
  short_code: string;
  discipline: string | null;
  platform_class_id: string | null;
  start_time: string | null;
  end_time: string | null;
};
type ContentRow = {
  title: string | null;
  unit_no: number | null;
  lesson_no: number | null;
};
type PlatformClass = {
  id: string;
  currentBookId?: string;
  current_book_id?: string;
  teacher_id?: string;
  followUpPedagogico?: { currentUnit?: string };
};
type PlatformBook = {
  id: string;
  name: string;
  bookUnits?: Array<{ id: string; title: string; index?: number; lessons?: string[] }>;
};
type PlatformReport = {
  id: string;
  class_date: string;
  class_info?: string;
  studentInfos?: Array<{ frequency?: string }>;
  unitBooks?: Array<{ book_unit_id: string; unit_lesson?: number[] }>;
};

function env() {
  return {
    api: process.env.PASSAPORTE_API_URL?.replace(/\/$/, ''),
    username: process.env.PASSAPORTE_USERNAME,
    password: process.env.PASSAPORTE_PASSWORD,
  };
}

async function signIn(api: string, username: string, password: string): Promise<string> {
  const response = await fetch(`${api}/sessions/sign-in-unified`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username, password }),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`Passaporte login ${response.status}`);
  const payload = (await response.json()) as { token?: unknown };
  if (typeof payload.token !== 'string' || !payload.token) throw new Error('Passaporte sem token');
  return payload.token;
}

function utcHm(iso: string): string {
  const match = iso.match(/T(\d{2}):(\d{2})/);
  return match ? `${match[1]}:${match[2]}` : '00:00';
}

/**
 * Creates (or updates) the real Passaporte class report for this occurrence.
 * `dryRun` returns the exact payload without writing, for safe verification.
 */
export async function POST(request: NextRequest) {
  if (!(await isProfessorRequest())) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    occurrenceId?: unknown;
    text?: unknown;
    students?: unknown;
    dryRun?: unknown;
  } | null;
  const occurrenceId = typeof body?.occurrenceId === 'string' ? body.occurrenceId.trim() : '';
  const text = typeof body?.text === 'string' ? body.text.trim().slice(0, 2000) : '';
  const students = normalizeStudents(body?.students);
  const dryRun = body?.dryRun === true;

  if (!occurrenceId || !text || students.length === 0) {
    return NextResponse.json(
      { error: 'Relatório, aula e alunos são obrigatórios para publicar.' },
      { status: 400 }
    );
  }
  const missingFeedback = students.filter(
    (student) => student.present && student.feedbacks.length === 0
  );
  if (missingFeedback.length > 0) {
    return NextResponse.json(
      {
        error: `${missingFeedback.length} aluno(s) presente(s) sem feedback comportamental.`,
      },
      { status: 400 }
    );
  }

  const config = env();
  if (!config.api || !config.username || !config.password) {
    return NextResponse.json(
      { error: 'Credenciais da plataforma não configuradas.' },
      { status: 503 }
    );
  }

  try {
    const [occurrence] = await adminSelect<OccurrenceRow[]>(
      `pp_occurrences?select=id,class_id,content_id,date,start_at,end_at,notes&id=eq.${encodeURIComponent(
        occurrenceId
      )}&limit=1`
    );
    if (!occurrence?.class_id) {
      return NextResponse.json({ error: 'Aula sem turma vinculada.' }, { status: 404 });
    }
    if (isRemovedOccurrence(occurrence.notes)) {
      return NextResponse.json({ error: 'Aula removida da agenda.' }, { status: 410 });
    }
    const [classroom] = await adminSelect<ClassRow[]>(
      `pp_classes?select=id,short_code,discipline,platform_class_id,start_time,end_time&id=eq.${encodeURIComponent(
        occurrence.class_id
      )}&limit=1`
    );
    if (!classroom?.platform_class_id) {
      return NextResponse.json({ error: 'Turma sem vínculo com a plataforma.' }, { status: 404 });
    }
    const [content] = occurrence.content_id
      ? await adminSelect<ContentRow[]>(
          `pp_content?select=title,unit_no,lesson_no&id=eq.${encodeURIComponent(occurrence.content_id)}&limit=1`
        )
      : [undefined];

    const token = await signIn(config.api, config.username, config.password);
    const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };

    const classes = (await (
      await fetch(`${config.api}/classes/my-classes`, { headers, cache: 'no-store' })
    ).json()) as PlatformClass[];
    const platformClass = classes.find((row) => row.id === classroom.platform_class_id);
    if (!platformClass) throw new Error('Turma não encontrada na plataforma');
    const bookId = platformClass.currentBookId ?? platformClass.current_book_id ?? '';
    if (!bookId) throw new Error('Turma sem livro atual');

    const books = (await (
      await fetch(`${config.api}/class-report/books`, { headers, cache: 'no-store' })
    ).json()) as PlatformBook[];
    const book = books.find((row) => row.id === bookId);
    if (!book) throw new Error('Livro atual não encontrado');
    const isEnglishClass =
      classroom.discipline === 'info' || classroom.discipline === 'pse-teens';
    const titleLesson = /aula\s*(\d+)/i.exec(content?.title ?? '')?.[1];
    const contentLesson = Math.max(
      content?.lesson_no ?? 0,
      titleLesson ? Number(titleLesson) : 0,
      1
    );
    const contentUnitNumber = isEnglishClass
      ? Math.max(content?.unit_no ?? 0, 1)
      : contentLesson;
    let unit =
      book.bookUnits?.find((row) =>
        row.title.toLowerCase().includes(`aula ${contentUnitNumber}`)
      ) ??
      book.bookUnits?.find((row) =>
        row.title.toLowerCase().includes(`unit ${contentUnitNumber}`)
      ) ??
      book.bookUnits?.[Math.max(0, contentUnitNumber - 1)];
    if (!unit) throw new Error('Unidade do livro não encontrada');
    let unitLesson = isEnglishClass ? Math.max(0, contentLesson - 1) : 0;
    let classInfo = text;

    const reports = (await (
      await fetch(
        `${config.api}/class-report/${encodeURIComponent(
          classroom.platform_class_id
        )}?orderBy=classDate&order=desc&page=1&limit=100`,
        { headers, cache: 'no-store' }
      )
    ).json()) as { data?: PlatformReport[] };
    const existing = (reports.data ?? []).find(
      (report) => report.class_date.slice(0, 10) === occurrence.date
    );
    const prior = (reports.data ?? []).filter(
      (report) =>
        report.class_date.slice(0, 10) < occurrence.date &&
        (!report.studentInfos ||
          report.studentInfos.some((student) => student.frequency === 'PRESENT'))
    );
    /* PSE Teens advances on every saved report, even a no-students one: the
       platform only has two lessons and cannot repeat the same one. */
    const allPrior = (reports.data ?? []).filter(
      (report) => report.class_date.slice(0, 10) < occurrence.date
    );
    const allReportedPairs = new Set(
      allPrior.flatMap(
        (report) =>
          report.unitBooks?.flatMap((row) =>
            (row.unit_lesson ?? []).map((lesson) => `${row.book_unit_id}:${lesson}`)
          ) ?? []
      )
    );
    const reportedPairs = new Set(
      prior.flatMap(
        (report) =>
          report.unitBooks?.flatMap((row) =>
            (row.unit_lesson ?? []).map((lesson) => `${row.book_unit_id}:${lesson}`)
          ) ?? []
      )
    );
    /* PSE avança a unidade da plataforma a cada relatório salvo (inclusive
       no_students): o curso tem A1..A7 e não pode repetir a mesma unidade. */
    const reportedUnits = new Set(
      allPrior.flatMap((report) => report.unitBooks?.map((row) => row.book_unit_id) ?? [])
    );

    /* PSE Teens and English cannot repeat a lesson in the platform. Always pick
       the next unreported unit/lesson, independent of the content's lesson. */
    if (classroom.discipline === 'pse-teens') {
      const next = book.bookUnits
        ?.flatMap((row, index) => {
          const count = Math.max(1, row.lessons?.length ?? 1);
          return Array.from({ length: count }, (_, lesson) => ({ row, index, lesson }));
        })
        .find(({ row, lesson }) => !allReportedPairs.has(`${row.id}:${lesson}`));
      if (next) {
        unit = next.row;
        unitLesson = next.lesson;
        const cleaned = text.replace(
          /^PSE\s+Teens[^;]*;\s*(?:Class|Aula)\s*\d+\s*-\s*/i,
          ''
        );
        classInfo = `PSE Teens - Aula ${next.lesson + 1} - ${cleaned}`;
      }
    } else if (isEnglishClass) {
      const next = book.bookUnits
        ?.flatMap((row, index) => {
          const count = Math.max(1, row.lessons?.length ?? 1);
          return Array.from({ length: count }, (_, lesson) => ({ row, index, lesson }));
        })
        .find(({ row, lesson }) => !reportedPairs.has(`${row.id}:${lesson}`));
      if (next) {
        unit = next.row;
        unitLesson = next.lesson;
        const unitNumber = (next.row.index ?? next.index) + 1;
        const cleaned = text.replace(/^Unit\s*\d+\s*;\s*Lesson\s*\d+\s*:?\s*/i, '');
        classInfo = `Unit ${unitNumber} ; Lesson ${next.lesson + 1}: ${cleaned}`;
      }
    } else if (classroom.discipline === 'pse') {
      /* Duas coisas separadas: a plataforma pega a próxima unidade disponível
         (A1..A7, inclusive depois de no_students), mas o TEXTO do relatório diz
         sempre Aula 1 ou Aula 2 — que é o que existe no Supp. */
      const next = book.bookUnits?.find((row) => !reportedUnits.has(row.id));
      if (next) unit = next;
      unitLesson = 0;
      const lessonLabel = pseLessonLabel(contentLesson);
      const cleaned = text.replace(
        /^PSE(?:\s+Coding(?:\s+\d+)?)?\s*;\s*Aula\s*\d+\s*[:\-–—]\s*/i,
        ''
      );
      classInfo = `PSE Aula ${lessonLabel} - ${cleaned}`;
    }

    const startHm = classroom.start_time?.slice(0, 5) ?? utcHm(occurrence.start_at);
    const endHm = classroom.end_time?.slice(0, 5) ?? utcHm(occurrence.end_at);

    const payload = {
      ...(existing ? { id: existing.id } : {}),
      bookId,
      unitBooks: [{ unitBookId: unit.id, unitLessons: [unitLesson] }],
      classDate: `${occurrence.date}T12:00:00.000Z`,
      classId: classroom.platform_class_id,
      startClass: `${occurrence.date}T${startHm}:00.000Z`,
      endClass: `${occurrence.date}T${endHm}:00.000Z`,
      classInfo,
      teacherId: platformClass.teacher_id,
      studentInfos: students.map((student) => ({
        studentId: student.id,
        description: '',
        feedbacks: student.present ? student.feedbacks : [],
        frequency: student.present ? 'PRESENT' : 'ABSENT',
        has_material: student.present ? student.hasMaterial === true : false,
      })),
      isEnglishClass,
    };

    if (dryRun) return NextResponse.json({ ok: true, dryRun: true, payload });

    const endpoint = existing
      ? `${config.api}/class-report/update/${existing.id}`
      : `${config.api}/class-report/create`;
    const response = await fetch(endpoint, {
      method: existing ? 'PUT' : 'POST',
      headers,
      body: JSON.stringify(payload),
      cache: 'no-store',
    });
    const responseText = await response.text();
    if (!response.ok) {
      return NextResponse.json(
        { error: `Passaporte recusou o relatório (${response.status}).`, detail: responseText.slice(0, 500) },
        { status: 502 }
      );
    }

    const saved = responseText ? (JSON.parse(responseText) as { id?: string }) : {};
    return NextResponse.json({ ok: true, reportId: saved.id ?? existing?.id ?? null });
  } catch (error) {
    return NextResponse.json(
      { error: 'Não foi possível publicar na plataforma.', detail: String(error).slice(0, 300) },
      { status: 502 }
    );
  }
}

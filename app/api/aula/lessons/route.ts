import { NextResponse } from 'next/server';
import { adminSelect } from '@/lib/supabase/admin';
import { isProfessorRequest } from '@/lib/auth/session';
import { CONTENT_MODEL } from '@/lib/flags';
import type { Lesson } from '@/lib/passaporte-lessons';
import {
  buildV2Lessons,
  type ClassRow,
  type ContentRow,
  type OccurrenceRow,
  type OverrideRow,
  type ReportRow,
} from '@/lib/aula/lessons-build';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Lessons with their resolved occurrences for `/professor`.
 *
 * Runs with the service role so the builder can read server-only `notes` and
 * `pp_reports` without exposing them: the browser receives only the resolved
 * Lesson objects (same shape as before). This mirrors `/api/occurrences/removed`.
 */
async function loadV2(): Promise<Lesson[]> {
  const [occurrences, contents, classes, overrides, reports] = await Promise.all([
    adminSelect<OccurrenceRow[]>(
      'pp_occurrences?select=id,class_id,content_id,date,start_at,end_at,status,snapshot,content_version,session_code,started_at,ended_at,platform_report_id,notes&order=date.asc&limit=5000'
    ),
    adminSelect<ContentRow[]>(
      'pp_content?select=id,title,total_min,deck_id,segments&status=eq.published&limit=500'
    ),
    adminSelect<ClassRow[]>(
      'pp_classes?select=id,short_code,weekday,start_time,end_time&limit=200'
    ),
    adminSelect<OverrideRow[]>(
      'pp_overrides?select=content_id,scope,scope_id,patch&slide_key=eq.__segments__&suppressed=eq.false&limit=1000'
    ),
    adminSelect<ReportRow[]>(
      'pp_reports?select=id,class_date,class_info&limit=5000'
    ),
  ]);
  return buildV2Lessons({ occurrences, contents, classes, overrides, reports });
}

async function loadLegacy(): Promise<Lesson[]> {
  const rows = await adminSelect<Array<{ id?: unknown; data?: unknown }>>(
    'pp_plans?select=id,data&limit=1000'
  );
  const lessons: Lesson[] = [];
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const { id, data } = row;
    if (!data || typeof data !== 'object') continue;
    lessons.push({ ...(data as Lesson), id: String(id) });
  }
  return lessons;
}

export async function GET() {
  if (!(await isProfessorRequest())) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  try {
    let lessons: Lesson[] = [];
    if (CONTENT_MODEL === 'v2') {
      try {
        const v2 = await loadV2();
        if (v2.length > 0) lessons = v2;
      } catch {
        lessons = [];
      }
    }
    if (lessons.length === 0) {
      try {
        lessons = await loadLegacy();
      } catch {
        lessons = [];
      }
    }
    return NextResponse.json({ lessons });
  } catch {
    return NextResponse.json({ error: 'internal' }, { status: 500 });
  }
}

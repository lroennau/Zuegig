import { REPORT_CATEGORIES, type ReportCategory, type ReportInput, type StatusReport } from '../types';

/** Same limits as in firebase/database.rules.json. */
export const REPORT_LIMITS = { coachMax: 3, noteMax: 140 };

export type CategoryInfo = { label: string; icon: string; coach: boolean };

/** Icons are Ionicons names. */
export const CATEGORY_INFO: Record<ReportCategory, CategoryInfo> = {
  voll: { label: 'Wagen überfüllt', icon: 'people', coach: true },
  bistro: { label: 'Bordbistro leer/geschlossen', icon: 'cafe', coach: false },
  wc: { label: 'Toilette defekt', icon: 'construct', coach: true },
  verspaetung: { label: 'Verspätung/Störung', icon: 'time', coach: false },
  klima: { label: 'Klimaanlage defekt', icon: 'thermometer', coach: true },
  sonstiges: { label: 'Sonstiges', icon: 'chatbubble-ellipses', coach: false },
};

export function isReportCategory(v: unknown): v is ReportCategory {
  return typeof v === 'string' && (REPORT_CATEGORIES as readonly string[]).includes(v);
}

/** Trims and limits the rider's input; drops the coach for categories without one. */
export function cleanReportInput(input: ReportInput): ReportInput {
  const coach = CATEGORY_INFO[input.category].coach ? cleanCoach(input.coach) : null;
  const note = (input.note ?? '').replace(/\s+/g, ' ').trim().slice(0, REPORT_LIMITS.noteMax);
  return { category: input.category, coach, note: note || null };
}

function cleanCoach(coach: string | null): string | null {
  const c = (coach ?? '').replace(/[^0-9]/g, '').slice(0, REPORT_LIMITS.coachMax);
  return c || null;
}

/** Validates a report from the backend (untrusted). Returns null if unusable. */
export function decodeReport(id: string, train: string, raw: unknown): StatusReport | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!isReportCategory(r.cat) || typeof r.ts !== 'number' || typeof r.by !== 'string') return null;
  const coach = typeof r.coach === 'string' ? cleanCoach(r.coach) : null;
  const note = typeof r.note === 'string' ? r.note.slice(0, REPORT_LIMITS.noteMax) : null;
  return { id, train, category: r.cat, coach, note: note || null, t: r.ts, by: r.by };
}

/** Reports of the same kind (category + coach) within the window, combined. */
export type ReportGroup = {
  key: string;
  category: ReportCategory;
  coach: string | null;
  /** Number of reports in the group (distinct authors). */
  count: number;
  /** Newest report time. */
  t: number;
  /** Notes, newest first (max. 3). */
  notes: string[];
  /** My own reports in the group, newest first (these can be deleted). */
  own: StatusReport[];
};

export function groupReports(reports: StatusReport[], opts: { now: number; maxAgeMs: number; myId?: string | null }): ReportGroup[] {
  const groups = new Map<string, { reports: StatusReport[] }>();
  for (const r of reports) {
    if (opts.now - r.t > opts.maxAgeMs) continue;
    const key = `${r.category}:${r.coach ?? ''}`;
    const g = groups.get(key);
    if (g) g.reports.push(r);
    else groups.set(key, { reports: [r] });
  }
  const result: ReportGroup[] = [];
  for (const [key, { reports: list }] of groups) {
    list.sort((a, b) => b.t - a.t);
    result.push({
      key,
      category: list[0].category,
      coach: list[0].coach,
      count: new Set(list.map((r) => r.by)).size,
      t: list[0].t,
      notes: [...new Set(list.flatMap((r) => (r.note ? [r.note] : [])))].slice(0, 3),
      own: opts.myId ? list.filter((r) => r.by === opts.myId) : [],
    });
  }
  return result.sort((a, b) => b.t - a.t);
}

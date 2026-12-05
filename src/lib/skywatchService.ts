import { supabase } from './supabase';

export interface SkywatchEditionIndexItem {
  edition_id: string;
  slug: string;
  week_start: string;
  week_end: string;
  status: 'published' | 'draft' | 'in_review' | string;
  title?: string;
  file?: string;
  updated_at?: string;
  event_count?: number;
}

export interface SkywatchEditionData {
  schema_version: string;
  edition: {
    edition_id: string;
    slug: string;
    title?: string;
    week_start: string;
    week_end: string;
    status: string;
    generated_at_ist: string;
    intro_md?: string;
    featured_event_ids?: string[];
  };
  sections: Record<
    string,
    {
      public: boolean;
      status: string;
      summary_md?: string;
      event_ids: string[];
    }
  >;
  daily_calendar: Array<{
    date: string;
    observing_summary_md?: string;
    window_note?: string;
    moon_note?: string;
    event_ids: string[];
  }>;
  events: any[];
}

export const SKYWATCH_TABLE_SQL = `CREATE TABLE IF NOT EXISTS public.skywatch_editions (
  edition_id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  week_start TEXT NOT NULL,
  week_end TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'published',
  title TEXT,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_skywatch_editions_week_start
  ON public.skywatch_editions (week_start DESC);

CREATE INDEX IF NOT EXISTS idx_skywatch_editions_slug
  ON public.skywatch_editions (slug);

ALTER TABLE public.skywatch_editions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read access to skywatch_editions"
  ON public.skywatch_editions
  FOR SELECT
  USING (true);

CREATE POLICY "Allow manage access to skywatch_editions"
  ON public.skywatch_editions
  FOR ALL
  USING (true)
  WITH CHECK (true);`;

export function normalizeWeekKey(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^skywatching-/, '')
    .replace(/^skywatch-/, '');
}

export function toSkywatchSlug(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[\u2012\u2013\u2014\u2015]/g, '-')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function quickCheckWeekJson(d: any): string[] {
  const w: string[] = [];
  if (!d || typeof d !== 'object') return ['Invalid JSON object'];
  if (!d.edition || !d.edition.edition_id || !d.edition.week_start || !d.edition.week_end) {
    w.push('Missing edition.edition_id, week_start, or week_end');
  }
  const need = [
    'sky_summary',
    'planets',
    'moon',
    'meteors',
    'comets',
    'eclipses',
    'deep_sky',
    'conjunctions'
  ];
  const miss = need.filter((k) => !(d.sections || {})[k]);
  if (miss.length) w.push('Missing sections: ' + miss.join(', '));
  if (!Array.isArray(d.daily_calendar) || d.daily_calendar.length !== 7) {
    w.push('daily_calendar must have exactly 7 days');
  }
  if (!Array.isArray(d.events)) w.push('events must be an array');
  const ids = new Set((d.events || []).map((e: any) => e.event_id));
  const refs = [
    ...(d.edition?.featured_event_ids || []),
    ...Object.values(d.sections || {}).flatMap((s: any) => s.event_ids || []),
    ...(d.daily_calendar || []).flatMap((x: any) => x.event_ids || [])
  ];
  const bad = [...new Set(refs.filter((r) => !ids.has(r)))];
  if (bad.length) w.push('Unknown event references: ' + bad.join(', '));
  return w;
}

export async function checkSkywatchTableReady(): Promise<{ ready: boolean; error?: string }> {
  if (!supabase) {
    return { ready: false, error: 'Supabase client is not configured (.env VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).' };
  }
  try {
    const { error } = await supabase.from('skywatch_editions').select('edition_id').limit(1);
    if (error) {
      return { ready: false, error: error.message };
    }
    return { ready: true };
  } catch (err: any) {
    return { ready: false, error: err?.message || 'Unable to reach skywatch_editions table.' };
  }
}

export async function getSkywatchIndex(): Promise<SkywatchEditionIndexItem[]> {
  const merged = new Map<string, SkywatchEditionIndexItem>();

  // 1. Static fallback /data/index.json (pre-bundled weeks)
  try {
    const r = await fetch('/data/index.json', { cache: 'no-store' });
    if (r.ok) {
      const json = await r.json();
      if (Array.isArray(json.editions)) {
        for (const item of json.editions) {
          merged.set(normalizeWeekKey(item.edition_id || item.slug), item);
        }
      }
    }
  } catch {}

  // 2. Supabase skywatch_editions table (shared database for all users)
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('skywatch_editions')
        .select('edition_id, slug, week_start, week_end, status, title, updated_at, data')
        .order('week_start', { ascending: false });
      if (!error && Array.isArray(data)) {
        for (const row of data) {
          const key = normalizeWeekKey(row.edition_id || row.slug);
          merged.set(key, {
            edition_id: row.edition_id,
            slug: row.slug,
            week_start: row.week_start,
            week_end: row.week_end,
            status: row.status || 'published',
            title: row.title || row.data?.edition?.title,
            updated_at: row.updated_at,
            event_count: Array.isArray(row.data?.events) ? row.data.events.length : undefined
          });
        }
      }
    } catch {}
  }

  return Array.from(merged.values()).sort((a, b) => (b.week_start || '').localeCompare(a.week_start || ''));
}

export async function getSkywatchEdition(slugOrId: string): Promise<SkywatchEditionData | null> {
  const norm = normalizeWeekKey(slugOrId);
  const candidateIds = [
    slugOrId,
    `skywatch-${norm.toUpperCase()}`,
    `skywatch-${norm}`,
    norm
  ];

  // 1. Supabase skywatch_editions table (shared database)
  if (supabase) {
    try {
      const cleanParam = String(slugOrId || '').trim();
      let { data, error } = await supabase
        .from('skywatch_editions')
        .select('edition_id, slug, status, title, data')
        .or(`slug.ilike.${cleanParam},edition_id.ilike.${cleanParam}`)
        .limit(1)
        .maybeSingle();

      if (!data && !error) {
        const fallback = await supabase
          .from('skywatch_editions')
          .select('edition_id, slug, status, title, data')
          .or(`edition_id.ilike.%${norm}%,slug.ilike.%${norm}%`)
          .limit(1)
          .maybeSingle();
        data = fallback.data;
        error = fallback.error;
      }

      if (!error && data?.data) {
        const d = data.data as SkywatchEditionData;
        if (d.edition) {
          if (data.status) d.edition.status = data.status;
          if (data.title) d.edition.title = data.title;
          if (data.slug) d.edition.slug = data.slug;
        }
        return d;
      }
    } catch {}
  }

  // 2. Static /data/ folder fallback
  const index = await getSkywatchIndex();
  const match = index.find(
    (x) => normalizeWeekKey(x.edition_id) === norm || normalizeWeekKey(x.slug) === norm
  );
  if (match?.file) {
    try {
      const r = await fetch(`/data/${match.file}`, { cache: 'no-store' });
      if (r.ok) return (await r.json()) as SkywatchEditionData;
    } catch {}
  }

  for (const cid of candidateIds) {
    try {
      const r = await fetch(`/data/${cid}.json`, { cache: 'no-store' });
      if (r.ok) return (await r.json()) as SkywatchEditionData;
    } catch {}
  }

  return null;
}

export async function saveSkywatchEdition(
  jsonData: SkywatchEditionData
): Promise<{ item: SkywatchEditionIndexItem; syncedToSupabase: boolean; warnings: string[] }> {
  if (!supabase) {
    throw new Error('Supabase is not configured. Please check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  }

  const warnings = quickCheckWeekJson(jsonData);
  const ed = jsonData.edition;
  if (!ed || !ed.edition_id || !ed.week_start || !ed.week_end) {
    throw new Error('Invalid Skywatch JSON: missing edition.edition_id, week_start, or week_end.');
  }

  const editionId = ed.edition_id;
  const slug = toSkywatchSlug(ed.slug || '') || toSkywatchSlug(ed.title || '') || normalizeWeekKey(editionId);
  const nowIso = new Date().toISOString();
  const status = (ed.status as any) || 'published';
  const title = ed.title || 'Weekly Night Sky Guide';
  ed.slug = slug;

  const { error } = await supabase.from('skywatch_editions').upsert(
    {
      edition_id: editionId,
      slug,
      week_start: ed.week_start,
      week_end: ed.week_end,
      status,
      title,
      data: jsonData,
      updated_at: nowIso
    },
    { onConflict: 'edition_id' }
  );

  if (error) {
    throw new Error(
      `Database error saving to skywatch_editions: ${error.message}. Run supabase/migrations/00010_create_skywatch_editions.sql in your Supabase SQL Editor.`
    );
  }

  const item: SkywatchEditionIndexItem = {
    edition_id: editionId,
    slug,
    week_start: ed.week_start,
    week_end: ed.week_end,
    status,
    title,
    file: `${editionId}.json`,
    updated_at: nowIso,
    event_count: Array.isArray(jsonData.events) ? jsonData.events.length : 0
  };

  return { item, syncedToSupabase: true, warnings };
}

export async function deleteSkywatchEdition(editionId: string): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  const { error } = await supabase.from('skywatch_editions').delete().eq('edition_id', editionId);
  if (error) {
    throw new Error(`Database error deleting ${editionId}: ${error.message}`);
  }
}

export async function updateSkywatchEditionStatus(
  editionId: string,
  status: 'published' | 'in_review' | 'draft'
): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const existing = await getSkywatchEdition(editionId);
  if (existing && existing.edition) {
    const updated: SkywatchEditionData = {
      ...existing,
      edition: {
        ...existing.edition,
        status,
      },
    };
    await saveSkywatchEdition(updated);
    return;
  }

  const { error } = await supabase
    .from('skywatch_editions')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('edition_id', editionId);

  if (error) {
    throw new Error(`Database error updating status: ${error.message}`);
  }
}

export async function bulkDeleteSkywatchEditions(editionIds: string[]): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  if (!editionIds.length) return;
  const { error } = await supabase.from('skywatch_editions').delete().in('edition_id', editionIds);
  if (error) {
    throw new Error(`Database error bulk deleting: ${error.message}`);
  }
}

export async function bulkUpdateSkywatchStatus(
  editionIds: string[],
  status: 'published' | 'in_review' | 'draft'
): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  if (!editionIds.length) return;

  await Promise.all(editionIds.map((id) => updateSkywatchEditionStatus(id, status)));
}

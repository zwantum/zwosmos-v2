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

const LS_INDEX_KEY = 'zw_skywatch_editions_index';
const LS_EDITION_PREFIX = 'zw_skywatch_edition_';
const STORAGE_BUCKET = 'blog-media';

export function normalizeWeekKey(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^week-/, '')
    .replace(/^skywatching-/, '')
    .replace(/^skywatch-/, '');
}

export function quickCheckWeekJson(d: any): string[] {
  const w: string[] = [];
  if (!d || typeof d !== 'object') return ['Not a JSON object'];
  if (d.schema_version !== '1.0.0') w.push('schema_version is not 1.0.0');
  if (!d.edition) w.push('Missing edition');
  const need = [
    'overview',
    'celestial_calendar',
    'meteor_watch',
    'comet_watch',
    'planet_moon_watch',
    'asteroid_transient_watch',
    'deep_sky',
    'solar_aurora',
    'citizen_science',
    'visual_opportunities',
    'daily_calendar',
    'editorial_caution',
    'ranked_priorities'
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

function readLocalIndex(): SkywatchEditionIndexItem[] {
  try {
    const raw = localStorage.getItem(LS_INDEX_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

function writeLocalIndex(items: SkywatchEditionIndexItem[]) {
  try {
    localStorage.setItem(LS_INDEX_KEY, JSON.stringify(items));
  } catch {}
}

function readLocalEdition(editionId: string): SkywatchEditionData | null {
  try {
    const raw = localStorage.getItem(LS_EDITION_PREFIX + editionId);
    if (raw) return JSON.parse(raw);
    // Also try matching normalized key
    const norm = normalizeWeekKey(editionId);
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LS_EDITION_PREFIX)) {
        const keyId = k.slice(LS_EDITION_PREFIX.length);
        if (normalizeWeekKey(keyId) === norm) {
          const v = localStorage.getItem(k);
          if (v) return JSON.parse(v);
        }
      }
    }
  } catch {}
  return null;
}

function writeLocalEdition(editionId: string, data: SkywatchEditionData) {
  try {
    localStorage.setItem(LS_EDITION_PREFIX + editionId, JSON.stringify(data));
  } catch {}
}

export async function getSkywatchIndex(): Promise<SkywatchEditionIndexItem[]> {
  const merged = new Map<string, SkywatchEditionIndexItem>();

  // 1. Static fallback /data/index.json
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

  // 2. Supabase skywatch_editions table (if created)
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

    // 3. Supabase Storage index (if uploaded)
    try {
      const { data: urlData } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl('skywatch/index.json');
      if (urlData?.publicUrl) {
        const r = await fetch(`${urlData.publicUrl}?t=${Date.now()}`, { cache: 'no-store' });
        if (r.ok) {
          const json = await r.json();
          if (Array.isArray(json.editions)) {
            for (const item of json.editions) {
              merged.set(normalizeWeekKey(item.edition_id || item.slug), item);
            }
          }
        }
      }
    } catch {}
  }

  // 4. LocalStorage overrides / uploaded editions
  for (const item of readLocalIndex()) {
    merged.set(normalizeWeekKey(item.edition_id || item.slug), item);
  }

  return Array.from(merged.values()).sort((a, b) => (b.week_start || '').localeCompare(a.week_start || ''));
}

export async function getSkywatchEdition(slugOrId: string): Promise<SkywatchEditionData | null> {
  const norm = normalizeWeekKey(slugOrId);

  // 1. LocalStorage (fastest / most recent local upload)
  const local = readLocalEdition(slugOrId);
  if (local) return local;

  const candidateIds = [
    slugOrId,
    `skywatch-${norm.toUpperCase()}`,
    `skywatch-${norm}`,
    norm
  ];

  // 2. Supabase skywatch_editions table
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('skywatch_editions')
        .select('edition_id, slug, data')
        .or(`edition_id.ilike.%${norm}%,slug.ilike.%${norm}%`)
        .limit(1)
        .maybeSingle();
      if (!error && data?.data) {
        return data.data as SkywatchEditionData;
      }
    } catch {}

    // 3. Supabase Storage JSON file
    for (const cid of candidateIds) {
      try {
        const { data: urlData } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(`skywatch/${cid}.json`);
        if (urlData?.publicUrl) {
          const r = await fetch(`${urlData.publicUrl}?t=${Date.now()}`, { cache: 'no-store' });
          if (r.ok) return (await r.json()) as SkywatchEditionData;
        }
      } catch {}
    }
  }

  // 4. Static /data/ folder fallback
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
  const warnings = quickCheckWeekJson(jsonData);
  const ed = jsonData.edition;
  if (!ed || !ed.edition_id || !ed.week_start || !ed.week_end) {
    throw new Error('Invalid Skywatch JSON: missing edition.edition_id, week_start, or week_end.');
  }

  const editionId = ed.edition_id;
  const slug = ed.slug || `skywatching-${normalizeWeekKey(editionId)}`;
  const item: SkywatchEditionIndexItem = {
    edition_id: editionId,
    slug,
    week_start: ed.week_start,
    week_end: ed.week_end,
    status: (ed.status as any) || 'published',
    title: ed.title || 'Weekly Night Sky Guide',
    file: `${editionId}.json`,
    updated_at: new Date().toISOString(),
    event_count: Array.isArray(jsonData.events) ? jsonData.events.length : 0
  };

  // Always save to localStorage immediately
  writeLocalEdition(editionId, jsonData);
  const currentLocal = readLocalIndex().filter(
    (x) => normalizeWeekKey(x.edition_id) !== normalizeWeekKey(editionId)
  );
  currentLocal.unshift(item);
  writeLocalIndex(currentLocal);

  let syncedToSupabase = false;

  if (supabase) {
    // Try Supabase skywatch_editions table
    try {
      const { error } = await supabase.from('skywatch_editions').upsert(
        {
          edition_id: editionId,
          slug,
          week_start: ed.week_start,
          week_end: ed.week_end,
          status: item.status,
          title: item.title,
          data: jsonData,
          updated_at: item.updated_at
        },
        { onConflict: 'edition_id' }
      );
      if (!error) syncedToSupabase = true;
    } catch {}

    // Also try Supabase Storage bucket
    try {
      const blob = new Blob([JSON.stringify(jsonData)], { type: 'application/json' });
      const { error: upErr } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(`skywatch/${editionId}.json`, blob, { upsert: true, contentType: 'application/json' });
      if (!upErr) {
        syncedToSupabase = true;
        const allIndex = await getSkywatchIndex();
        const idxBlob = new Blob([JSON.stringify({ editions: allIndex, latest: allIndex[0]?.edition_id })], {
          type: 'application/json'
        });
        await supabase.storage
          .from(STORAGE_BUCKET)
          .upload('skywatch/index.json', idxBlob, { upsert: true, contentType: 'application/json' });
      }
    } catch {}
  }

  return { item, syncedToSupabase, warnings };
}

export async function deleteSkywatchEdition(editionId: string): Promise<void> {
  const norm = normalizeWeekKey(editionId);
  try {
    localStorage.removeItem(LS_EDITION_PREFIX + editionId);
    const next = readLocalIndex().filter((x) => normalizeWeekKey(x.edition_id) !== norm);
    writeLocalIndex(next);
  } catch {}

  if (supabase) {
    try {
      await supabase.from('skywatch_editions').delete().eq('edition_id', editionId);
    } catch {}

    try {
      await supabase.storage.from(STORAGE_BUCKET).remove([`skywatch/${editionId}.json`]);
    } catch {}
  }
}

export async function updateSkywatchEditionStatus(
  editionId: string,
  status: 'published' | 'in_review' | 'draft'
): Promise<void> {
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

  // Fallback for index-only entries without JSON uploaded yet
  const norm = normalizeWeekKey(editionId);
  const localIdx = readLocalIndex();
  const found = localIdx.find((x) => normalizeWeekKey(x.edition_id) === norm);
  if (found) {
    found.status = status;
    found.updated_at = new Date().toISOString();
    writeLocalIndex(localIdx);
  }

  if (supabase) {
    try {
      await supabase
        .from('skywatch_editions')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('edition_id', editionId);
    } catch {}
  }
}

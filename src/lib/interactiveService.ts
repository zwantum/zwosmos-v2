import { supabase } from './supabase';
import { SIMULATIONS_CATALOG } from './simulationsCatalog';

export interface InteractiveQuizQuestion {
  q: string;
  options: string[];
  answer: number;
  why: string;
}

export interface InteractiveTeacherCard {
  icon?: 'book' | 'group' | 'question';
  title: string;
  body?: string;
  list_type?: 'ol' | 'ul';
  items?: string[];
}

export interface InteractiveSimulationContent {
  slug: string;
  title: string;
  subtitle?: string;
  intro?: string;
  category?: string;
  is_3d?: boolean;
  sim_html_path?: string;
  updated_at_label?: string;
  updated_at_iso?: string;
  seo?: {
    title?: string;
    description?: string;
    canonical?: string;
    og_title?: string;
    og_description?: string;
    og_image?: string;
    teaches?: string[];
    about?: string[];
  };
  at_a_glance?: {
    subject?: string;
    level?: string;
    time_to_explore?: string;
    works_on?: string;
  };
  simulation?: {
    title?: string;
    launch_label?: string;
    subtitle?: string;
    tip?: string;
  };
  concept?: {
    kicker?: string;
    title?: string;
    lead?: string;
    subsections?: Array<{
      heading: string;
      body_html: string;
    }>;
    scale_cards?: Array<{
      value: string;
      label: string;
    }>;
    timeline?: {
      title?: string;
      note?: string;
      items: Array<{
        time: string;
        title: string;
        detail?: string;
        highlight?: boolean;
      }>;
    };
  };
  faq?: Array<{
    q: string;
    a: string;
  }>;
  quiz?: {
    title?: string;
    lead?: string;
    questions: InteractiveQuizQuestion[];
  };
  teachers?: {
    title?: string;
    cards: InteractiveTeacherCard[];
  };
  embed?: {
    title?: string;
    lead?: string;
  };
  related?: Array<{
    slug: string;
    title: string;
    desc: string;
    thumb_gradient?: string;
  }>;
  cta?: {
    title?: string;
    lead?: string;
  };
}

export interface InteractiveSimulationRecord {
  slug: string;
  title: string;
  category: string;
  short_desc?: string;
  sim_html_path?: string;
  is_3d?: boolean;
  status: 'published' | 'in_review' | 'draft' | string;
  content?: InteractiveSimulationContent;
  updated_at?: string;
}

export const SIMULATION_HTML_FILES: Record<string, string> = Object.fromEntries(
  SIMULATIONS_CATALOG.filter((s) => s.htmlPath).map((s) => [s.slug, s.htmlPath!])
);

export const INTERACTIVE_TABLE_SQL = `CREATE TABLE IF NOT EXISTS public.interactive_simulations (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'orbits',
  short_desc TEXT,
  sim_html_path TEXT,
  is_3d BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'published',
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_interactive_simulations_status
  ON public.interactive_simulations (status);

ALTER TABLE public.interactive_simulations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read access to interactive_simulations"
  ON public.interactive_simulations
  FOR SELECT
  USING (true);

CREATE POLICY "Allow manage access to interactive_simulations"
  ON public.interactive_simulations
  FOR ALL
  USING (true)
  WITH CHECK (true);`;

export function toInteractiveSlug(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[\u2012\u2013\u2014\u2015]/g, '-')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function checkInteractiveTableReady(): Promise<{ ready: boolean; error?: string }> {
  if (!supabase) {
    return { ready: false, error: 'Supabase client is not configured.' };
  }
  try {
    const { error } = await supabase.from('interactive_simulations').select('slug').limit(1);
    if (error) return { ready: false, error: error.message };
    return { ready: true };
  } catch (err: any) {
    return { ready: false, error: err?.message || 'Unable to reach interactive_simulations table.' };
  }
}

export async function getInteractiveSimulations(): Promise<InteractiveSimulationRecord[]> {
  if (!supabase) return [];
  try {
    const { data, error } = await supabase
      .from('interactive_simulations')
      .select('slug, title, category, short_desc, sim_html_path, is_3d, status, content, updated_at')
      .order('updated_at', { ascending: false });
    if (!error && Array.isArray(data)) {
      return data as InteractiveSimulationRecord[];
    }
  } catch {}
  return [];
}

export async function getInteractiveSimulationBySlug(
  slug: string
): Promise<InteractiveSimulationRecord | null> {
  if (!supabase || !slug) return null;
  try {
    const clean = slug.trim().toLowerCase();
    const { data, error } = await supabase
      .from('interactive_simulations')
      .select('slug, title, category, short_desc, sim_html_path, is_3d, status, content, updated_at')
      .ilike('slug', clean)
      .limit(1)
      .maybeSingle();
    if (!error && data) {
      return data as InteractiveSimulationRecord;
    }
  } catch {}
  return null;
}

export async function saveInteractiveSimulation(
  record: InteractiveSimulationRecord
): Promise<InteractiveSimulationRecord> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  const slug = toInteractiveSlug(record.slug || record.title);
  if (!slug || !record.title) {
    throw new Error('Simulation slug and title are required.');
  }
  const nowIso = new Date().toISOString();
  const payload = {
    slug,
    title: record.title,
    category: record.category || 'orbits',
    short_desc: record.short_desc || record.content?.subtitle || '',
    sim_html_path: record.sim_html_path || SIMULATION_HTML_FILES[slug] || '',
    is_3d: !!record.is_3d,
    status: record.status || 'published',
    content: {
      ...(record.content || {}),
      slug,
      title: record.title,
      sim_html_path: record.sim_html_path || record.content?.sim_html_path || SIMULATION_HTML_FILES[slug] || '',
    },
    updated_at: nowIso,
  };

  const { error } = await supabase
    .from('interactive_simulations')
    .upsert(payload, { onConflict: 'slug' });

  if (error) {
    throw new Error(
      `Database error saving to interactive_simulations: ${error.message}. Run supabase/migrations/00011_create_interactive_simulations.sql in Supabase SQL Editor.`
    );
  }
  return payload;
}

export async function updateInteractiveSimulationStatus(
  slug: string,
  status: 'published' | 'in_review' | 'draft'
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase
    .from('interactive_simulations')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('slug', slug);
  if (error) throw new Error(`Database error updating status: ${error.message}`);
}

export async function bulkUpdateInteractiveStatus(
  slugs: string[],
  status: 'published' | 'in_review' | 'draft'
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  if (!slugs.length) return;
  const { error } = await supabase
    .from('interactive_simulations')
    .update({ status, updated_at: new Date().toISOString() })
    .in('slug', slugs);
  if (error) throw new Error(`Database error updating statuses: ${error.message}`);
}

export async function deleteInteractiveSimulation(slug: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('interactive_simulations').delete().eq('slug', slug);
  if (error) throw new Error(`Database error deleting ${slug}: ${error.message}`);
}

export async function bulkDeleteInteractiveSimulations(slugs: string[]): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  if (!slugs.length) return;
  const { error } = await supabase.from('interactive_simulations').delete().in('slug', slugs);
  if (error) throw new Error(`Database error bulk deleting: ${error.message}`);
}

export const SAMPLE_SIMULATION_CONTENT_JSON: InteractiveSimulationContent = {
  slug: 'frames-of-motion',
  title: 'Frames of Motion',
  subtitle: 'Watch how the motion of the Moon, Earth, Sun and galaxies transforms across 8 cosmic reference frames.',
  intro:
    'Stand on Earth and the Moon circles us every 27.3 days. Step back to the Sun and that circle becomes a gentle wave. Zoom out to the Milky Way and the whole Solar System spirals in a giant helix. Switch reference frames and watch the exact same universe redraw itself.',
  category: 'orbits',
  is_3d: false,
  sim_html_path: '/simulations/frames-of-motion.html',
  updated_at_label: '9 Dec 2026',
  updated_at_iso: '2026-12-09',
  at_a_glance: {
    subject: 'Astronomy · Orbital Mechanics',
    level: 'Age 10+ · Grades 5–12',
    time_to_explore: '10–20 minutes',
    works_on: 'Desktop · Laptop · Tablet · Mobile · Smartboard',
  },
  simulation: {
    title: 'Frames of Motion simulation',
    launch_label: 'Launch simulation',
    subtitle: 'Loads in a moment · best in full screen',
    tip: 'Press Esc to leave full screen.',
  },
  concept: {
    kicker: 'The idea behind it',
    title: 'Why motion depends on where you watch from',
    lead: 'Nothing in the universe stands completely still — yet every speed and path you measure depends on your reference frame.',
    subsections: [
      {
        heading: 'One universe, eight different paths',
        body_html:
          '<p>From Earth, the Moon traces a tidy ellipse. From the Sun, the Moon weaves along Earth’s orbit at 30 km/s. From the galactic centre, the Sun carries all eight planets in a 230 km/s helix tilted 60° to the galactic plane.</p>',
      },
      {
        heading: 'No single centre',
        body_html:
          '<p>At cosmic scales, space itself expands. Distant galaxies recede from us, yet an observer in a distant galaxy sees the Milky Way receding just the same. Motion is always relative to the frame you choose.</p>',
      },
    ],
    scale_cards: [
      { value: '1 km/s', label: 'Moon around Earth' },
      { value: '30 km/s', label: 'Earth around the Sun' },
      { value: '230 km/s', label: 'Sun around the Milky Way' },
      { value: '110 km/s', label: 'Milky Way toward Andromeda' },
    ],
    timeline: {
      title: 'The 8 reference frames',
      note: 'Each step zooms outward from the Earth–Moon pair to the expanding universe.',
      items: [
        { time: 'Frame 1', title: 'Earth-centred', detail: 'Moon orbits every 27.3 days' },
        { time: 'Frame 2', title: 'Sun-centred (Earth & Moon)', detail: '30 km/s orbital wave' },
        { time: 'Frame 3', title: 'Inner Solar System', detail: 'Mercury, Venus, Earth, Mars' },
        { time: 'Frame 4', title: 'Solar System barycentre', detail: 'Sun wobbles around the balance point' },
        { time: 'Frame 5', title: 'Helical Solar System', detail: '230 km/s through the Milky Way' },
        { time: 'Frame 6', title: 'Milky Way disc', detail: '230 million year galactic orbit', highlight: true },
        { time: 'Frame 7', title: 'Local Group', detail: 'Milky Way & Andromeda approach', highlight: true },
        { time: 'Frame 8', title: 'Expanding Universe', detail: 'Hubble flow — no centre', highlight: true },
      ],
    },
  },
  faq: [
    {
      q: 'What is a reference frame?',
      a: 'A reference frame is the viewpoint or coordinate system you choose to measure position and speed from. Changing the frame changes the shape and speed of the path you see, even though the physical motion is unchanged.',
    },
    {
      q: 'Why do planetary orbits look like a helix around the Milky Way?',
      a: 'Because the Sun moves at about 230 km/s around the galactic centre while the planets orbit the Sun in a plane tilted roughly 60° to that motion.',
    },
  ],
  quiz: {
    title: 'Quick quiz: Frames of Motion',
    lead: 'Check your understanding after exploring the simulation.',
    questions: [
      {
        q: 'Roughly how fast does Earth orbit the Sun?',
        options: ['1 km/s', '30 km/s', '230 km/s', '1,000 km/s'],
        answer: 1,
        why: 'Earth travels around the Sun at roughly 30 km/s (about 107,000 km/h).',
      },
      {
        q: 'Which point does the whole Solar System actually balance and turn around?',
        options: ['The exact centre of Earth', 'The Solar System barycentre', 'Jupiter’s north pole', 'The Andromeda Galaxy'],
        answer: 1,
        why: 'Every body, including the Sun, orbits the Solar System barycentre — pulled mostly by Jupiter.',
      },
    ],
  },
  teachers: {
    title: 'Teaching with Frames of Motion',
    cards: [
      {
        icon: 'book',
        title: 'Warm-up (5 min)',
        body: 'Ask students: “How fast are you moving right now while sitting in your chair?” Compare Earth’s spin, Earth’s orbit, and the Sun’s galactic speed.',
      },
      {
        icon: 'group',
        title: 'Group activity',
        list_type: 'ol',
        items: [
          'Start in Frame 1 (Moon around Earth) and switch to Frame 2 (Sun-centred).',
          'Ask students to predict what the Moon’s path looks like from the Sun.',
          'Run the Guided Tour and discuss why no single point is the centre of the universe.',
        ],
      },
      {
        icon: 'question',
        title: 'Discussion questions',
        list_type: 'ul',
        items: [
          'Why don’t the planets trail behind the Sun like a comet’s tail?',
          'How does switching the observer in Frame 8 prove there is no cosmic centre?',
        ],
      },
    ],
  },
  embed: {
    title: 'Embed this simulation on your site',
    lead: 'Put Frames of Motion straight into your class website, LMS or blog. It stays free, needs no account and updates automatically.',
  },
  related: [
    { slug: 'eclipse', title: 'Zwosmos Eclipse Lab', desc: 'Solar and lunar eclipses in 3D.' },
    { slug: 'solar-system-explorer', title: 'Solar System Explorer', desc: 'True-scale 3D Solar System.' },
    { slug: 'robotic-explorers', title: 'Robotic Explorers', desc: 'Where humanity’s spacecraft are today.' },
  ],
  cta: {
    title: 'Keep exploring the universe',
    lead: 'Run this simulation with your class, then jump into another Zwosmos interactive. Every one is free.',
  },
};

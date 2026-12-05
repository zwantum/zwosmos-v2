-- Create skywatch_editions table for global public Skywatch weekly planner data
CREATE TABLE IF NOT EXISTS public.skywatch_editions (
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

-- Public read access so all visitors can view published Skywatch editions
CREATE POLICY "Allow public read access to skywatch_editions"
  ON public.skywatch_editions
  FOR SELECT
  USING (true);

-- Allow admin writes
CREATE POLICY "Allow manage access to skywatch_editions"
  ON public.skywatch_editions
  FOR ALL
  USING (true)
  WITH CHECK (true);

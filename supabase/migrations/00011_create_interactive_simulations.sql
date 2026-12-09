-- Create interactive_simulations table for simulation detail pages & JSON content
CREATE TABLE IF NOT EXISTS public.interactive_simulations (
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
  WITH CHECK (true);

ALTER TABLE public.resources
  ADD COLUMN IF NOT EXISTS unit TEXT;

CREATE INDEX IF NOT EXISTS idx_resources_unit
  ON public.resources(unit);

CREATE INDEX IF NOT EXISTS idx_resources_academic_year
  ON public.resources(academic_year);

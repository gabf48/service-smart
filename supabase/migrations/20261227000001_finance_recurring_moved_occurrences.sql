-- Allow a specific recurring occurrence to render on a different date than
-- its scheduled one (e.g. a bill that usually lands on the 5th was paid on
-- the 18th). NULL = the occurrence stays on its scheduled date.
ALTER TABLE public.personal_finance_occurrence_overrides
  ADD COLUMN IF NOT EXISTS moved_to_date date;

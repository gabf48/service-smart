ALTER TABLE public.personal_finance_recurring_payments
  ADD COLUMN IF NOT EXISTS frequency text NOT NULL DEFAULT 'monthly',
  ADD COLUMN IF NOT EXISTS payment_days smallint[] NOT NULL DEFAULT ARRAY[1]::smallint[];

UPDATE public.personal_finance_recurring_payments
SET payment_days = ARRAY[payment_day]::smallint[];

ALTER TABLE public.personal_finance_recurring_payments
  ADD CONSTRAINT personal_finance_recurring_frequency_check
  CHECK (
    (
      frequency = 'daily'
      AND cardinality(payment_days) = 0
    )
    OR (
      frequency = 'monthly'
      AND cardinality(payment_days) > 0
      AND payment_days <@ ARRAY[
        1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16,
        17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31
      ]::smallint[]
    )
  );

ALTER TABLE public.personal_finance_recurring_payments
  ADD CONSTRAINT personal_finance_recurring_id_user_unique UNIQUE (id, user_id);

CREATE TABLE IF NOT EXISTS public.personal_finance_occurrence_overrides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recurring_payment_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  occurrence_date date NOT NULL,
  actual_amount numeric(14, 2) NOT NULL CHECK (actual_amount >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (recurring_payment_id, occurrence_date),
  FOREIGN KEY (recurring_payment_id, user_id)
    REFERENCES public.personal_finance_recurring_payments (id, user_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS personal_finance_overrides_user_date_idx
  ON public.personal_finance_occurrence_overrides (user_id, occurrence_date);

ALTER TABLE public.personal_finance_occurrence_overrides ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Personal finance occurrence override owner access"
  ON public.personal_finance_occurrence_overrides;
CREATE POLICY "Personal finance occurrence override owner access"
  ON public.personal_finance_occurrence_overrides
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid() AND public.can_manage_personal_finances())
  WITH CHECK (user_id = auth.uid() AND public.can_manage_personal_finances());

GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.personal_finance_occurrence_overrides
  TO authenticated;

GRANT ALL
  ON public.personal_finance_occurrence_overrides
  TO service_role;

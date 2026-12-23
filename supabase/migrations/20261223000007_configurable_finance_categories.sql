CREATE TABLE IF NOT EXISTS public.personal_finance_categories (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category_code text NOT NULL,
  label text NOT NULL CHECK (btrim(label) <> ''),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, category_code)
);

CREATE UNIQUE INDEX IF NOT EXISTS personal_finance_categories_user_label_idx
  ON public.personal_finance_categories (user_id, lower(label));

ALTER TABLE public.personal_finance_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Personal finance category owner access"
  ON public.personal_finance_categories;
CREATE POLICY "Personal finance category owner access"
  ON public.personal_finance_categories
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid() AND public.can_manage_personal_finances())
  WITH CHECK (user_id = auth.uid() AND public.can_manage_personal_finances());

GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.personal_finance_categories
  TO authenticated;

GRANT ALL
  ON public.personal_finance_categories
  TO service_role;

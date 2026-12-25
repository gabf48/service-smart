ALTER TABLE public.personal_finance_entries
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'other',
  ADD COLUMN IF NOT EXISTS is_planned boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS import_key text;

CREATE UNIQUE INDEX IF NOT EXISTS personal_finance_entries_user_import_key_idx
  ON public.personal_finance_entries (user_id, import_key);

ALTER TABLE public.personal_finance_recurring_payments
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'other';

CREATE TABLE IF NOT EXISTS public.personal_finance_balance_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  snapshot_date date NOT NULL,
  snapshot_kind text NOT NULL CHECK (snapshot_kind IN ('daily', 'monthly')),
  account_code text NOT NULL CHECK (account_code IN ('ing', 'bt', 'revolut', 'cash')),
  balance numeric(14, 2) NOT NULL,
  import_key text,
  UNIQUE (user_id, snapshot_date, snapshot_kind, account_code)
);

CREATE TABLE IF NOT EXISTS public.personal_finance_imports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_fingerprint text NOT NULL,
  file_name text NOT NULL,
  transaction_count integer NOT NULL CHECK (transaction_count >= 0),
  snapshot_count integer NOT NULL CHECK (snapshot_count >= 0),
  imported_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, file_fingerprint)
);

CREATE INDEX IF NOT EXISTS personal_finance_snapshots_user_date_idx
  ON public.personal_finance_balance_snapshots (user_id, snapshot_date);

ALTER TABLE public.personal_finance_balance_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_finance_imports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Personal finance balance snapshot owner access"
  ON public.personal_finance_balance_snapshots;
CREATE POLICY "Personal finance balance snapshot owner access"
  ON public.personal_finance_balance_snapshots
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid() AND public.can_manage_personal_finances())
  WITH CHECK (user_id = auth.uid() AND public.can_manage_personal_finances());

DROP POLICY IF EXISTS "Personal finance import owner access"
  ON public.personal_finance_imports;
CREATE POLICY "Personal finance import owner access"
  ON public.personal_finance_imports
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid() AND public.can_manage_personal_finances())
  WITH CHECK (user_id = auth.uid() AND public.can_manage_personal_finances());

GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.personal_finance_balance_snapshots, public.personal_finance_imports
  TO authenticated;

GRANT ALL
  ON public.personal_finance_balance_snapshots, public.personal_finance_imports
  TO service_role;

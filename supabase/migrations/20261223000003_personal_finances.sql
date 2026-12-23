CREATE OR REPLACE FUNCTION public.can_manage_personal_finances()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
      AND (
        (
          jsonb_typeof(admin_menu_access) = 'array'
          AND admin_menu_access ? 'personal-finances'
        )
        OR (
          jsonb_typeof(admin_menu_access) = 'object'
          AND admin_menu_access ->> 'personal-finances' = 'true'
        )
      )
  );
$$;

GRANT EXECUTE ON FUNCTION public.can_manage_personal_finances() TO authenticated;

CREATE TABLE IF NOT EXISTS public.personal_finance_accounts (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_code text NOT NULL CHECK (account_code IN ('ing', 'bt', 'revolut', 'cash')),
  opening_balance numeric(14, 2) NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, account_code)
);

CREATE TABLE IF NOT EXISTS public.personal_finance_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_date date NOT NULL,
  account_code text NOT NULL CHECK (account_code IN ('ing', 'bt', 'revolut', 'cash')),
  entry_type text NOT NULL CHECK (entry_type IN ('income', 'expense')),
  title text NOT NULL,
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.personal_finance_recurring_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_code text NOT NULL CHECK (account_code IN ('ing', 'bt', 'revolut', 'cash')),
  entry_type text NOT NULL CHECK (entry_type IN ('income', 'expense')),
  title text NOT NULL,
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  payment_day smallint NOT NULL CHECK (payment_day BETWEEN 1 AND 31),
  start_date date NOT NULL,
  end_date date,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS personal_finance_entries_user_date_idx
  ON public.personal_finance_entries (user_id, entry_date);

CREATE INDEX IF NOT EXISTS personal_finance_recurring_user_idx
  ON public.personal_finance_recurring_payments (user_id, payment_day);

ALTER TABLE public.personal_finance_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_finance_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_finance_recurring_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Personal finance account owner access" ON public.personal_finance_accounts;
CREATE POLICY "Personal finance account owner access"
  ON public.personal_finance_accounts
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid() AND public.can_manage_personal_finances())
  WITH CHECK (user_id = auth.uid() AND public.can_manage_personal_finances());

DROP POLICY IF EXISTS "Personal finance entry owner access" ON public.personal_finance_entries;
CREATE POLICY "Personal finance entry owner access"
  ON public.personal_finance_entries
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid() AND public.can_manage_personal_finances())
  WITH CHECK (user_id = auth.uid() AND public.can_manage_personal_finances());

DROP POLICY IF EXISTS "Personal finance recurring owner access" ON public.personal_finance_recurring_payments;
CREATE POLICY "Personal finance recurring owner access"
  ON public.personal_finance_recurring_payments
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid() AND public.can_manage_personal_finances())
  WITH CHECK (user_id = auth.uid() AND public.can_manage_personal_finances());

GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.personal_finance_accounts,
     public.personal_finance_entries,
     public.personal_finance_recurring_payments
  TO authenticated;

GRANT ALL
  ON public.personal_finance_accounts,
     public.personal_finance_entries,
     public.personal_finance_recurring_payments
  TO service_role;

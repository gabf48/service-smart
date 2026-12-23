ALTER TABLE public.personal_finance_accounts
  ADD COLUMN IF NOT EXISTS label text,
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;

UPDATE public.personal_finance_accounts
SET label = CASE account_code
  WHEN 'ing' THEN 'ING'
  WHEN 'bt' THEN 'BT'
  WHEN 'revolut' THEN 'Revolut'
  WHEN 'cash' THEN 'Cash'
  ELSE initcap(replace(account_code, '-', ' '))
END
WHERE label IS NULL OR btrim(label) = '';

ALTER TABLE public.personal_finance_accounts
  ALTER COLUMN label SET NOT NULL;

ALTER TABLE public.personal_finance_entries
  DROP CONSTRAINT IF EXISTS personal_finance_entries_account_code_check;

ALTER TABLE public.personal_finance_recurring_payments
  DROP CONSTRAINT IF EXISTS personal_finance_recurring_payments_account_code_check;

ALTER TABLE public.personal_finance_balance_snapshots
  DROP CONSTRAINT IF EXISTS personal_finance_balance_snapshots_account_code_check;

ALTER TABLE public.personal_finance_accounts
  DROP CONSTRAINT IF EXISTS personal_finance_accounts_account_code_check;

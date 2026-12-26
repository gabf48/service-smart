-- Allow "transfer" as a personal finance entry type: money moved between the
-- user's own accounts, with no income/expense effect.
-- destination_account_code is set only for transfers and must differ from
-- the source account (personal_finance_entries.account_code).
ALTER TABLE public.personal_finance_entries
  DROP CONSTRAINT IF EXISTS personal_finance_entries_entry_type_check;

ALTER TABLE public.personal_finance_entries
  ADD COLUMN IF NOT EXISTS destination_account_code text;

ALTER TABLE public.personal_finance_entries
  ADD CONSTRAINT personal_finance_entries_entry_type_check
  CHECK (entry_type IN ('income', 'expense', 'transfer'));

ALTER TABLE public.personal_finance_entries
  DROP CONSTRAINT IF EXISTS personal_finance_entries_transfer_check;

ALTER TABLE public.personal_finance_entries
  ADD CONSTRAINT personal_finance_entries_transfer_check
  CHECK (
    entry_type <> 'transfer'
    OR (destination_account_code IS NOT NULL AND destination_account_code <> account_code)
  );

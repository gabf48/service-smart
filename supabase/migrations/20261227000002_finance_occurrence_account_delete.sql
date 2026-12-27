-- Let a specific recurring occurrence be adjusted per occurrence:
--  * account_code: pay the occurrence from a different card than the base one
--    (NULL = keep the recurring payment's account).
--  * deleted: mark the occurrence as cancelled without touching the base
--    recurring payment (default false).
ALTER TABLE public.personal_finance_occurrence_overrides
  ADD COLUMN IF NOT EXISTS account_code text,
  ADD COLUMN IF NOT EXISTS deleted boolean NOT NULL DEFAULT false;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'personal_finance_occurrence_overrides_account_code_check'
  ) THEN
    ALTER TABLE public.personal_finance_occurrence_overrides
      ADD CONSTRAINT personal_finance_occurrence_overrides_account_code_check
      CHECK (account_code IS NULL OR account_code IN ('ing', 'bt', 'revolut', 'cash'));
  END IF;
END $$;
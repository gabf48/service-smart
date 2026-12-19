-- Salary expectations: currency + period, with automatic conversions computed client-side.
-- salary_period: 'hour' | 'day' | 'week' | 'month' (month = implicit default)

ALTER TABLE public.service_client_applications
  ADD COLUMN IF NOT EXISTS salary_currency text NOT NULL DEFAULT 'RON',
  ADD COLUMN IF NOT EXISTS salary_period text NOT NULL DEFAULT 'month';

ALTER TABLE public.service_client_applications
  DROP CONSTRAINT IF EXISTS service_client_applications_salary_period_check;
ALTER TABLE public.service_client_applications
  ADD CONSTRAINT service_client_applications_salary_period_check
  CHECK (salary_period IN ('hour', 'day', 'week', 'month'));

COMMENT ON COLUMN public.service_client_applications.salary_currency IS 'Currency of salary_expectation_min/max and salary_offered (e.g. RON, EUR, USD, GBP)';
COMMENT ON COLUMN public.service_client_applications.salary_period IS 'Period unit for salary values: hour | day | week | month';
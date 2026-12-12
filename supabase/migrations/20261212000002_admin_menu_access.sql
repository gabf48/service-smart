-- Add admin_menu_access JSONB column to profiles for per-user admin menu access control
-- Keys: service, cauta-componente, admin-users (User Management)

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS admin_menu_access JSONB DEFAULT '{}'::jsonb;

-- Add comment explaining the structure
COMMENT ON COLUMN public.profiles.admin_menu_access IS 'JSON object controlling admin menu access. Keys: service (Service page), cauta-componente (Component Search), admin-users (User Management). Values: boolean true/false.';

-- Create index for faster queries on admin_menu_access
CREATE INDEX IF NOT EXISTS idx_profiles_admin_menu_access ON public.profiles USING GIN (admin_menu_access);

-- Grant permissions
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
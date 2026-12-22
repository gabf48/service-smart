-- Fix: profiles had RLS enabled with only SELECT policies on production,
-- so admin UPDATEs from /admin/users (role, is_active, admin_menu_access)
-- silently matched 0 rows and never persisted. Staging already had the
-- equivalent "Admins can update profiles" policy, which is why the feature
-- only appeared broken on production.

DROP POLICY IF EXISTS "admin updates all profiles" ON public.profiles;
CREATE POLICY "admin updates all profiles" ON public.profiles
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
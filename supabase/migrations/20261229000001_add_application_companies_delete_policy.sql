-- Add missing DELETE RLS policy on service_application_companies.
--
-- Problem: the companies table only has SELECT/INSERT/UPDATE policies
-- (20261217000002_add_client_applications.sql). With no DELETE policy,
-- deleteApplicationCompanies() / deleteApplicationCompany() silently delete
-- zero rows under RLS and report success. The UI removes the companies
-- optimistically, but after a page refresh they reappear because they were
-- never actually deleted from the database.
--
-- Fix: reuse the SECURITY DEFINER is_service_admin() helper (introduced in
-- 20261218000001_fix_admin_delete_policies.sql; it checks public.profiles.role,
-- the same source the app uses via app/context/authService.ts) and create the
-- missing DELETE policy. The Companies tab is admin-only
-- (ProtectedRoute role="admin"), so an admin-only delete is consistent with the
-- other admin DELETE policies (app_delete_admin, app_docs_delete_admin, ...).

CREATE OR REPLACE FUNCTION public.is_service_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_service_admin() TO authenticated;

DROP POLICY IF EXISTS "app_companies_delete" ON public.service_application_companies;
CREATE POLICY "app_companies_delete" ON public.service_application_companies
  FOR DELETE TO authenticated
  USING (public.is_service_admin());

-- Fix admin DELETE policies across service tables + storage.
--
-- Problem: every admin DELETE policy checked
--   auth.uid() IN (SELECT id FROM auth.users WHERE raw_user_meta_data->>'role' = 'admin')
-- but:
--   1. the `authenticated` role has no SELECT grant on auth.users, so the policy
--      expression fails with "permission denied for table users" (42501) and the
--      DELETE errors out instead of silently matching zero rows;
--   2. user_metadata.role is not set for any user (roles live in public.profiles.role),
--      so even if it were readable the check would never pass.
--
-- Fix: a SECURITY DEFINER helper that checks public.profiles.role (the same source
-- the app uses via app/context/authService.ts getUserRole), and recreate every
-- affected policy to use it.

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

-- Service tables (from 20261122000000_service_schema.sql)
DROP POLICY IF EXISTS "clients_delete" ON public.service_clients;
CREATE POLICY "clients_delete" ON public.service_clients
  FOR DELETE TO authenticated USING (public.is_service_admin());

DROP POLICY IF EXISTS "devices_delete" ON public.service_devices;
CREATE POLICY "devices_delete" ON public.service_devices
  FOR DELETE TO authenticated USING (public.is_service_admin());

DROP POLICY IF EXISTS "photos_delete" ON public.service_photos;
CREATE POLICY "photos_delete" ON public.service_photos
  FOR DELETE TO authenticated USING (public.is_service_admin());

DROP POLICY IF EXISTS "components_delete" ON public.service_device_components;
CREATE POLICY "components_delete" ON public.service_device_components
  FOR DELETE TO authenticated USING (public.is_service_admin());

DROP POLICY IF EXISTS "history_delete" ON public.service_client_history;
CREATE POLICY "history_delete" ON public.service_client_history
  FOR DELETE TO authenticated USING (public.is_service_admin());

DROP POLICY IF EXISTS "offers_delete" ON public.service_offers;
CREATE POLICY "offers_delete" ON public.service_offers
  FOR DELETE TO authenticated USING (public.is_service_admin());

DROP POLICY IF EXISTS "transactions_delete" ON public.service_transactions;
CREATE POLICY "transactions_delete" ON public.service_transactions
  FOR DELETE TO authenticated USING (public.is_service_admin());

-- Applications (from 20261217000002_add_client_applications.sql)
DROP POLICY IF EXISTS "app_delete_admin" ON public.service_client_applications;
CREATE POLICY "app_delete_admin" ON public.service_client_applications
  FOR DELETE TO authenticated USING (public.is_service_admin());

DROP POLICY IF EXISTS "app_docs_delete_admin" ON public.service_application_documents;
CREATE POLICY "app_docs_delete_admin" ON public.service_application_documents
  FOR DELETE TO authenticated USING (public.is_service_admin());

-- Storage bucket objects (from 20261125000004_create_service_photos_bucket.sql)
DROP POLICY IF EXISTS "service_photos_delete" ON storage.objects;
CREATE POLICY "service_photos_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'service-photos' AND public.is_service_admin());
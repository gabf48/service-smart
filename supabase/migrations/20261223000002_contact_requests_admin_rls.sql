ALTER TABLE public.contact_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view contact requests" ON public.contact_requests;
CREATE POLICY "Admins can view contact requests"
  ON public.contact_requests
  FOR SELECT
  TO authenticated
  USING (public.is_service_admin());

DROP POLICY IF EXISTS "Admins can update contact requests" ON public.contact_requests;
CREATE POLICY "Admins can update contact requests"
  ON public.contact_requests
  FOR UPDATE
  TO authenticated
  USING (public.is_service_admin())
  WITH CHECK (public.is_service_admin());

DROP POLICY IF EXISTS "Anyone can create contact requests" ON public.contact_requests;
CREATE POLICY "Anyone can create contact requests"
  ON public.contact_requests
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

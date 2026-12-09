-- Create the service-photos storage bucket and its object policies.
-- Previously these existed only as comments in
-- 20261125000002_storage_bucket_policies.sql and had to be created by
-- hand in the Dashboard; they were never created on the production
-- project, so photo uploads failed there. Idempotent: safe to re-run.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'service-photos',
  'service-photos',
  true,
  52428800,
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "service_photos_upload" ON storage.objects;
CREATE POLICY "service_photos_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'service-photos');

DROP POLICY IF EXISTS "service_photos_select" ON storage.objects;
CREATE POLICY "service_photos_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'service-photos');

DROP POLICY IF EXISTS "service_photos_update" ON storage.objects;
CREATE POLICY "service_photos_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'service-photos')
  WITH CHECK (bucket_id = 'service-photos');

DROP POLICY IF EXISTS "service_photos_delete" ON storage.objects;
CREATE POLICY "service_photos_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'service-photos' AND
    auth.uid() IN (SELECT id FROM auth.users WHERE raw_user_meta_data->>'role' = 'admin')
  );

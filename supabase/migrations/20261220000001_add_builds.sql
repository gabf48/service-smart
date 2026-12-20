-- Builds (aplicații desktop .exe / .msi) — upload de admin, download de useri.
--
-- Bucket-ul `builds` e PRIVAT: uploadul și generarea de signed URLs se fac
-- server-side cu service role (app/api/builds/*), deci nu e nevoie de politici
-- de SELECT pe storage.objects. Politicile de mai jos doar blochează accesul
-- direct al userilor la obiecte (admin rămâne singurul cu access full).
--
-- Idempotentă: pe production tabelul/bucket-ul existau deja (create manual),
-- așa că totul folosește IF NOT EXISTS / OR REPLACE / DROP ... IF EXISTS.

CREATE TABLE IF NOT EXISTS public.builds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version text NOT NULL,
  release_notes text,
  file_name text NOT NULL,            -- numele original al fișierului
  storage_path text NOT NULL UNIQUE,  -- calea în bucket-ul `builds`
  file_type text NOT NULL CHECK (file_type IN ('exe', 'msi')),
  file_size bigint NOT NULL DEFAULT 0,
  download_count integer NOT NULL DEFAULT 0,
  uploaded_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.builds ENABLE ROW LEVEL SECURITY;

-- Toți utilizatorii logați văd build-urile (pentru download + contorizor)
DROP POLICY IF EXISTS "builds_select_authenticated" ON public.builds;
CREATE POLICY "builds_select_authenticated" ON public.builds
  FOR SELECT TO authenticated USING (true);

-- Doar adminii pot adăuga/șterge (rutele API folosesc și service role,
-- dar politicia acoperă și scrierile directe din client)
DROP POLICY IF EXISTS "builds_insert_admin" ON public.builds;
CREATE POLICY "builds_insert_admin" ON public.builds
  FOR INSERT TO authenticated WITH CHECK (public.is_service_admin());

DROP POLICY IF EXISTS "builds_delete_admin" ON public.builds;
CREATE POLICY "builds_delete_admin" ON public.builds
  FOR DELETE TO authenticated USING (public.is_service_admin());

-- Incrementăm contorul doar prin RPC (SECURITY DEFINER), ca userii să nu
-- poată actualiza direct rândul.
CREATE OR REPLACE FUNCTION public.increment_build_download_count(build_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  UPDATE public.builds
  SET download_count = download_count + 1
  WHERE id = build_id;
$$;

GRANT EXECUTE ON FUNCTION public.increment_build_download_count(uuid) TO authenticated;

-- Bucket privat pentru build-uri (până la 1 GB / fișier)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('builds', 'builds', false, 1073741824, NULL)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "builds_bucket_admin_insert" ON storage.objects;
CREATE POLICY "builds_bucket_admin_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'builds' AND public.is_service_admin());

DROP POLICY IF EXISTS "builds_bucket_admin_delete" ON storage.objects;
CREATE POLICY "builds_bucket_admin_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'builds' AND public.is_service_admin());
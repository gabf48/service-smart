CREATE TABLE IF NOT EXISTS public.admin_review_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    review_id UUID NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
    recipient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    read_at TIMESTAMPTZ,
    CONSTRAINT admin_review_notifications_recipient_review_unique UNIQUE (recipient_id, review_id)
);

CREATE INDEX IF NOT EXISTS idx_admin_review_notifications_unread
    ON public.admin_review_notifications (recipient_id, created_at DESC)
    WHERE read_at IS NULL;

ALTER TABLE public.admin_review_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_review_notifications REPLICA IDENTITY FULL;

GRANT SELECT, UPDATE ON public.admin_review_notifications TO authenticated;

DROP POLICY IF EXISTS "Admins can read their review notifications" ON public.admin_review_notifications;
CREATE POLICY "Admins can read their review notifications"
    ON public.admin_review_notifications
    FOR SELECT
    TO authenticated
    USING (recipient_id = auth.uid());

DROP POLICY IF EXISTS "Admins can mark their review notifications read" ON public.admin_review_notifications;
CREATE POLICY "Admins can mark their review notifications read"
    ON public.admin_review_notifications
    FOR UPDATE
    TO authenticated
    USING (recipient_id = auth.uid())
    WITH CHECK (recipient_id = auth.uid());

CREATE OR REPLACE FUNCTION public.create_pending_review_notifications()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF NEW.is_approved IS TRUE THEN
        RETURN NEW;
    END IF;

    INSERT INTO public.admin_review_notifications (review_id, recipient_id)
    SELECT NEW.id, profiles.id
    FROM public.profiles AS profiles
    WHERE profiles.role = 'admin'
      AND (
        COALESCE(profiles.admin_menu_access, '{}'::jsonb) = '{}'::jsonb
        OR profiles.admin_menu_access = '[]'::jsonb
        OR (
          jsonb_typeof(profiles.admin_menu_access) = 'array'
          AND profiles.admin_menu_access ? 'reviews'
        )
        OR (
          jsonb_typeof(profiles.admin_menu_access) = 'object'
          AND profiles.admin_menu_access ->> 'reviews' = 'true'
        )
      )
    ON CONFLICT (recipient_id, review_id) DO NOTHING;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.create_pending_review_notifications() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS reviews_create_pending_notifications ON public.reviews;
CREATE TRIGGER reviews_create_pending_notifications
    AFTER INSERT ON public.reviews
    FOR EACH ROW
    EXECUTE FUNCTION public.create_pending_review_notifications();

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_publication
        WHERE pubname = 'supabase_realtime'
          AND puballtables = false
    ) AND NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = 'admin_review_notifications'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.admin_review_notifications;
    END IF;
END;
$$;

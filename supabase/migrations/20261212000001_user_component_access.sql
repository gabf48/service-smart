-- User Component Access: Many-to-many relationship between profiles and service_component_types
-- Allows admins to grant component-level access to users

CREATE TABLE IF NOT EXISTS public.user_component_access (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    component_type_id UUID NOT NULL REFERENCES public.service_component_types(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id, component_type_id)
);

CREATE INDEX IF NOT EXISTS idx_user_component_access_user_id ON public.user_component_access(user_id);
CREATE INDEX IF NOT EXISTS idx_user_component_access_component_type_id ON public.user_component_access(component_type_id);

-- Enable RLS
ALTER TABLE public.user_component_access ENABLE ROW LEVEL SECURITY;

-- Policies: authenticated users can read their own access, admins can manage all
CREATE POLICY "user_component_access_read_own" ON public.user_component_access
    FOR SELECT TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "user_component_access_read_all" ON public.user_component_access
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "user_component_access_insert" ON public.user_component_access
    FOR INSERT TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "user_component_access_update" ON public.user_component_access
    FOR UPDATE TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "user_component_access_delete" ON public.user_component_access
    FOR DELETE TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'
        )
    );

-- Service role can do everything
GRANT ALL ON TABLE public.user_component_access TO service_role;
-- Client Applications Tracking (CV/Job Applications)
-- Allows clients to track companies they've applied to with full stage history

-- ============================================================================
-- LOOKUP TABLES
-- ============================================================================

-- Application stages (configurable from UI)
CREATE TABLE IF NOT EXISTS public.service_application_stages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    description TEXT DEFAULT '',
    color TEXT NOT NULL DEFAULT '#1f6feb',
    text_color TEXT NOT NULL DEFAULT '#ffffff',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_final BOOLEAN NOT NULL DEFAULT FALSE,  -- e.g., 'Angajat', 'Respins'
    is_positive BOOLEAN NOT NULL DEFAULT FALSE, -- e.g., 'Ofertă', 'Angajat' vs 'Respins', 'Retras'
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Application source (where they applied)
CREATE TABLE IF NOT EXISTS public.service_application_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,  -- 'LinkedIn', 'eJobs', 'BestJobs', 'Site companie', 'Referal', 'Agentie', 'Altul'
    icon TEXT DEFAULT '',
    color TEXT DEFAULT '#1f6feb',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- MAIN TABLES
-- ============================================================================

-- Companies/Employers (can be reused across applications)
CREATE TABLE IF NOT EXISTS public.service_application_companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    website TEXT DEFAULT '',
    industry TEXT DEFAULT '',
    size TEXT DEFAULT '',  -- 'Startup (1-10)', 'Mică (11-50)', 'Mijlocie (51-200)', 'Mare (201-1000)', 'Enterprise (1000+)'
    location TEXT DEFAULT '',  -- City, Remote, Hybrid
    notes TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(name)
);

-- Applications (each application to a company)
CREATE TABLE IF NOT EXISTS public.service_client_applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES public.service_clients(id) ON DELETE CASCADE,
    company_id UUID NOT NULL REFERENCES public.service_application_companies(id) ON DELETE RESTRICT,
    position_title TEXT NOT NULL,  -- Job title applied for
    source_id UUID REFERENCES public.service_application_sources(id) ON DELETE SET NULL,
    stage_id UUID NOT NULL REFERENCES public.service_application_stages(id) ON DELETE RESTRICT,
    applied_date DATE NOT NULL DEFAULT CURRENT_DATE,
    deadline_date DATE,  -- Optional deadline for response
    salary_expectation_min INTEGER,  -- In RON, monthly gross
    salary_expectation_max INTEGER,
    salary_offered INTEGER,  -- Final offer if reached
    contract_type TEXT DEFAULT '',  -- 'Full-time', 'Part-time', 'Contractor', 'Internship', 'Freelance'
    work_mode TEXT DEFAULT '',  -- 'Remote', 'Hybrid', 'On-site', 'Relocation required'
    contact_person TEXT DEFAULT '',  -- Recruiter/HR name
    contact_email TEXT DEFAULT '',
    contact_phone TEXT DEFAULT '',
    job_url TEXT DEFAULT '',  -- Link to job posting
    job_description TEXT DEFAULT '',  -- Copied from posting
    notes TEXT DEFAULT '',  -- Private notes
    is_active BOOLEAN NOT NULL DEFAULT TRUE,  -- False when closed (hired/rejected/withdrawn)
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Application stage history (full audit trail)
CREATE TABLE IF NOT EXISTS public.service_application_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID NOT NULL REFERENCES public.service_client_applications(id) ON DELETE CASCADE,
    from_stage_id UUID REFERENCES public.service_application_stages(id) ON DELETE SET NULL,
    to_stage_id UUID NOT NULL REFERENCES public.service_application_stages(id) ON DELETE RESTRICT,
    changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,  -- Who made the change
    change_reason TEXT DEFAULT '',  -- Why stage changed
    metadata JSONB DEFAULT '{}',  -- Extra data (e.g., interview details, feedback)
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Documents attached to application (CV, cover letter, etc.)
CREATE TABLE IF NOT EXISTS public.service_application_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID NOT NULL REFERENCES public.service_client_applications(id) ON DELETE CASCADE,
    file_name TEXT NOT NULL,
    storage_path TEXT NOT NULL,  -- Supabase Storage path
    file_size INTEGER,
    mime_type TEXT,
    document_type TEXT DEFAULT 'cv',  -- 'cv', 'cover_letter', 'portfolio', 'certificate', 'other'
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- INDEXES
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_service_application_stages_sort ON public.service_application_stages(sort_order);
CREATE INDEX IF NOT EXISTS idx_service_application_companies_name ON public.service_application_companies(name);
CREATE INDEX IF NOT EXISTS idx_service_client_applications_client ON public.service_client_applications(client_id);
CREATE INDEX IF NOT EXISTS idx_service_client_applications_company ON public.service_client_applications(company_id);
CREATE INDEX IF NOT EXISTS idx_service_client_applications_stage ON public.service_client_applications(stage_id);
CREATE INDEX IF NOT EXISTS idx_service_client_applications_active ON public.service_client_applications(is_active);
CREATE INDEX IF NOT EXISTS idx_service_client_applications_applied_date ON public.service_client_applications(applied_date DESC);
CREATE INDEX IF NOT EXISTS idx_service_application_history_application ON public.service_application_history(application_id);
CREATE INDEX IF NOT EXISTS idx_service_application_history_created ON public.service_application_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_service_application_documents_application ON public.service_application_documents(application_id);

-- ============================================================================
-- RLS (Row Level Security)
-- ============================================================================
ALTER TABLE public.service_application_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_application_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_application_companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_client_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_application_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_application_documents ENABLE ROW LEVEL SECURITY;

-- Lookup tables - read for all authenticated
CREATE POLICY "app_stages_read_all" ON public.service_application_stages FOR SELECT TO authenticated USING (true);
CREATE POLICY "app_sources_read_all" ON public.service_application_sources FOR SELECT TO authenticated USING (true);

-- Companies - read for all, write for authenticated
CREATE POLICY "app_companies_read_all" ON public.service_application_companies FOR SELECT TO authenticated USING (true);
CREATE POLICY "app_companies_insert" ON public.service_application_companies FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "app_companies_update" ON public.service_application_companies FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

-- Applications - users can manage their own, admins can manage all
CREATE POLICY "app_read_own" ON public.service_client_applications FOR SELECT TO authenticated USING (
    client_id IN (SELECT id FROM public.service_clients)  -- All authenticated can read (admin area)
);
CREATE POLICY "app_insert_own" ON public.service_client_applications FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "app_update_own" ON public.service_client_applications FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "app_delete_admin" ON public.service_client_applications FOR DELETE TO authenticated
    USING (
        auth.uid() IN (SELECT id FROM auth.users WHERE raw_user_meta_data->>'role' = 'admin')
    );

-- History - read for all authenticated
CREATE POLICY "app_history_read_all" ON public.service_application_history FOR SELECT TO authenticated USING (true);
CREATE POLICY "app_history_insert" ON public.service_application_history FOR INSERT TO authenticated WITH CHECK (true);

-- Documents - read for all, insert for authenticated
CREATE POLICY "app_docs_read_all" ON public.service_application_documents FOR SELECT TO authenticated USING (true);
CREATE POLICY "app_docs_insert" ON public.service_application_documents FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "app_docs_delete_admin" ON public.service_application_documents FOR DELETE TO authenticated
    USING (
        auth.uid() IN (SELECT id FROM auth.users WHERE raw_user_meta_data->>'role' = 'admin')
    );

-- Service role can do everything
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

-- ============================================================================
-- TRIGGERS updated_at
-- ============================================================================
CREATE TRIGGER trigger_service_app_companies_updated_at
    BEFORE UPDATE ON public.service_application_companies
    FOR EACH ROW EXECUTE FUNCTION public.update_service_updated_at();

CREATE TRIGGER trigger_service_client_applications_updated_at
    BEFORE UPDATE ON public.service_client_applications
    FOR EACH ROW EXECUTE FUNCTION public.update_service_updated_at();

-- ============================================================================
-- SEED DATA - Application Stages
-- ============================================================================
INSERT INTO public.service_application_stages (name, description, color, text_color, sort_order, is_final, is_positive) VALUES
    ('Aplicat', 'Aplicatie trimisa, astept raspuns', '#1f6feb', '#ffffff', 0, FALSE, FALSE),
    ('Screening CV', 'CV-ul este revizuit de recruiter', '#d29922', '#ffffff', 1, FALSE, FALSE),
    ('Interviu telefonic', 'Primul contact telefonic', '#a371f7', '#ffffff', 2, FALSE, FALSE),
    ('Interviu tehnic', 'Interviu tehnic / test practic', '#f0883e', '#ffffff', 3, FALSE, FALSE),
    ('Interviu managerial', 'Interviu cu managerul de echipa', '#db61a2', '#ffffff', 4, FALSE, FALSE),
    ('Interviu HR / Final', 'Interviu final cu HR / Director', '#633cce', '#ffffff', 5, FALSE, FALSE),
    ('Ofertă extinsă', 'Oferta de salariu/beneficii prezentata', '#3fb950', '#ffffff', 6, FALSE, TRUE),
    ('Negociere', 'Negociere salariu / beneficii / start date', '#d29922', '#ffffff', 7, FALSE, TRUE),
    ('Ofertă acceptată', 'Oferta acceptata, astept contract', '#238636', '#ffffff', 8, FALSE, TRUE),
    ('Contract semnat', 'Contract semnat, data de start fixata', '#0550ae', '#ffffff', 9, TRUE, TRUE),
    ('Angajat', 'Inceput lucru oficial', '#0969da', '#ffffff', 10, TRUE, TRUE),
    ('Respins de ei', 'Compania a respins candidatura', '#f85149', '#ffffff', 11, TRUE, FALSE),
    ('Retras de mine', 'Am retras aplicatia / Am refuzat oferta', '#8b949e', '#ffffff', 12, TRUE, FALSE),
    ('Fără răspuns', 'Nu au raspuns in timp util / Ghosted', '#6e7681', '#ffffff', 13, TRUE, FALSE)
ON CONFLICT (name) DO NOTHING;

-- ============================================================================
-- SEED DATA - Application Sources
-- ============================================================================
INSERT INTO public.service_application_sources (name, icon, color, sort_order) VALUES
    ('LinkedIn', '💼', '#0a66c2', 0),
    ('eJobs', '🌐', '#e24d1e', 1),
    ('BestJobs', '🎯', '#00b8a9', 2),
    ('Hipo.ro', '📋', '#4a90d9', 3),
    ('Site companie', '🏢', '#1f6feb', 4),
    ('Referal / Cunoștință', '🤝', '#238636', 5),
    ('Agenție recrutare', '🔍', '#a371f7', 6),
    ('JobFair / Eveniment', '🎪', '#db61a2', 7),
    ('Facebook / Grupe', '👥', '#1877f2', 8),
    ('Altul', '📝', '#6e7681', 9)
ON CONFLICT (name) DO NOTHING;
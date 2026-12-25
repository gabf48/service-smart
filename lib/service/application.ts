/**
 * Service Smart - Client Applications (CV / Job Applications Tracking)
 */

import { serviceSupabase } from './supabase';
import { logHistory } from './history';
import type {
  ServiceApplicationStage,
  ServiceApplicationSource,
  ServiceApplicationCompany,
  ServiceClientApplication,
  ServiceApplicationHistory,
  ServiceApplicationDocument,
  ApplicationStats,
  CreateApplicationCompanyInput,
  UpdateApplicationCompanyInput,
  CreateClientApplicationInput,
  UpdateClientApplicationInput,
  CreateApplicationHistoryInput,
  CreateApplicationDocumentInput,
} from './types';

// ============================================================================
// APPLICATION STAGES (Lookup)
// ============================================================================

export async function listApplicationStages(): Promise<ServiceApplicationStage[]> {
  const { data, error } = await serviceSupabase
    .from('service_application_stages')
    .select('*')
    .order('sort_order', { ascending: true });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function getApplicationStage(stageId: string): Promise<ServiceApplicationStage | null> {
  const { data, error } = await serviceSupabase
    .from('service_application_stages')
    .select('*')
    .eq('id', stageId)
    .single();
  if (error) {
    if (error.code === 'PGRST116') return null;
    throw new Error(error.message);
  }
  return data;
}

export async function getDefaultApplicationStage(): Promise<ServiceApplicationStage | null> {
  const { data, error } = await serviceSupabase
    .from('service_application_stages')
    .select('*')
    .eq('name', 'Aplicat')
    .single();
  if (error) {
    if (error.code === 'PGRST116') return null;
    throw new Error(error.message);
  }
  return data;
}

// ============================================================================
// APPLICATION SOURCES (Lookup)
// ============================================================================

export async function listApplicationSources(): Promise<ServiceApplicationSource[]> {
  const { data, error } = await serviceSupabase
    .from('service_application_sources')
    .select('*')
    .order('sort_order', { ascending: true });
  if (error) throw new Error(error.message);
  return data || [];
}

// ============================================================================
// COMPANIES
// ============================================================================

export async function listApplicationCompanies(search?: string): Promise<ServiceApplicationCompany[]> {
  let query = serviceSupabase
    .from('service_application_companies')
    .select('*')
    .order('name', { ascending: true });

  if (search) {
    query = query.ilike('name', `%${search}%`);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data || [];
}

export async function getApplicationCompany(companyId: string): Promise<ServiceApplicationCompany | null> {
  const { data, error } = await serviceSupabase
    .from('service_application_companies')
    .select('*')
    .eq('id', companyId)
    .single();
  if (error) {
    if (error.code === 'PGRST116') return null;
    throw new Error(error.message);
  }
  return data;
}

export async function createApplicationCompany(input: CreateApplicationCompanyInput): Promise<string> {
  const { data, error } = await serviceSupabase
    .from('service_application_companies')
    .insert(input)
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  return data.id;
}

export async function updateApplicationCompany(companyId: string, input: UpdateApplicationCompanyInput): Promise<void> {
  const { error } = await serviceSupabase
    .from('service_application_companies')
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq('id', companyId);
  if (error) throw new Error(error.message);
}

export async function deleteApplicationCompany(companyId: string): Promise<void> {
  const { error } = await serviceSupabase
    .from('service_application_companies')
    .delete()
    .eq('id', companyId);
  if (error) throw new Error(error.message);
}

export async function deleteApplicationCompanies(companyIds: string[]): Promise<void> {
  if (companyIds.length === 0) return;

  const { error } = await serviceSupabase
    .from('service_application_companies')
    .delete()
    .in('id', companyIds);
  if (error) throw new Error(error.message);
}

export async function getOrCreateCompany(name: string): Promise<string> {
  // Try to find existing
  const { data: existing } = await serviceSupabase
    .from('service_application_companies')
    .select('id')
    .ilike('name', name)
    .single();

  if (existing) return existing.id;

  // Create new
  return createApplicationCompany({ name });
}

// ============================================================================
// APPLICATIONS - READ
// ============================================================================

export async function listClientApplications(clientId: string, activeOnly = true): Promise<ServiceClientApplication[]> {
  let query = serviceSupabase
    .from('service_client_applications')
    .select(`
      *,
      company:service_application_companies(*),
      stage:service_application_stages(*),
      source:service_application_sources(*)
    `)
    .order('applied_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (clientId !== "all") {
    query = query.eq('client_id', clientId);
  }

  if (activeOnly) {
    query = query.eq('is_active', true);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data || [];
}

export async function getApplicationWithDetails(applicationId: string): Promise<ServiceClientApplication | null> {
  const { data, error } = await serviceSupabase
    .from('service_client_applications')
    .select(`
      *,
      company:service_application_companies(*),
      stage:service_application_stages(*),
      source:service_application_sources(*),
      history:service_application_history(
        *,
        from_stage:service_application_stages!service_application_history_from_stage_id_fkey(*),
        to_stage:service_application_stages!service_application_history_to_stage_id_fkey(*)
      ),
      documents:service_application_documents(*)
    `)
    .eq('id', applicationId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw new Error(error.message);
  }

  // Sort history by date
  if (data.history) {
    data.history.sort((a: { created_at: string }, b: { created_at: string }) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  return data;
}

export async function getApplicationStats(clientId: string): Promise<ApplicationStats> {
  let query = serviceSupabase
    .from('service_client_applications')
    .select(`
      id,
      is_active,
      stage:service_application_stages(name, is_positive, is_final),
      source:service_application_sources(name),
      applied_date,
      history:service_application_history(created_at)
    `);

  if (clientId !== "all") {
    query = query.eq('client_id', clientId);
  }

  const { data, error } = await query;

  if (error) throw new Error(error.message);

  const apps = data || [];
  const total = apps.length;
  const active = apps.filter(a => a.is_active).length;

  // By stage
  const byStage: Record<string, number> = {};
  apps.forEach(a => {
    const stage = Array.isArray(a.stage) ? a.stage[0] : a.stage;
    const stageName = stage?.name || 'Necunoscut';
    byStage[stageName] = (byStage[stageName] || 0) + 1;
  });

  // By source
  const bySource: Record<string, number> = {};
  apps.forEach(a => {
    const source = Array.isArray(a.source) ? a.source[0] : a.source;
    const sourceName = source?.name || 'Necunoscut';
    bySource[sourceName] = (bySource[sourceName] || 0) + 1;
  });

  // Response rate: applications that got past "Aplicat" stage
  const responded = apps.filter(a => {
    const stage = Array.isArray(a.stage) ? a.stage[0] : a.stage;
    return stage?.name !== 'Aplicat';
  }).length;
  const responseRate = total > 0 ? Math.round((responded / total) * 100) : 0;

  // Avg days to first response (from applied to first stage change)
  let avgDaysToResponse: number | null = null;
  const withResponse = apps.filter(a => a.history && a.history.length > 0);
  if (withResponse.length > 0) {
    const totalDays = withResponse.reduce((sum, a) => {
      const applied = new Date(a.applied_date);
      const firstChange = new Date(a.history[0].created_at);
      const diff = (firstChange.getTime() - applied.getTime()) / (1000 * 60 * 60 * 24);
      return sum + diff;
    }, 0);
    avgDaysToResponse = Math.round(totalDays / withResponse.length * 10) / 10;
  }

  return { total, active, byStage, bySource, responseRate, avgDaysToResponse };
}

// ============================================================================
// APPLICATIONS - WRITE
// ============================================================================

export async function createClientApplication(input: CreateClientApplicationInput): Promise<ServiceClientApplication> {
  // Get default stage if not provided
  let stageId = input.stage_id;
  if (!stageId) {
    const defaultStage = await getDefaultApplicationStage();
    if (defaultStage) stageId = defaultStage.id;
  }

  const { data, error } = await serviceSupabase
    .from('service_client_applications')
    .insert({
      ...input,
      stage_id: stageId,
    })
    .select(`
      *,
      company:service_application_companies(*),
      stage:service_application_stages(*),
      source:service_application_sources(*)
    `)
    .single();
  if (error) throw new Error(error.message);

  // Log initial history entry
  if (stageId) {
    await logApplicationHistory({
      application_id: data.id,
      to_stage_id: stageId,
      change_reason: 'Aplicatie creată',
    });
  }

  // Log to client history
  await logHistory(input.client_id, 'Aplicatie job adăugată', input.position_title);

  return data as ServiceClientApplication;
}

export async function updateClientApplication(applicationId: string, input: UpdateClientApplicationInput): Promise<void> {
  // Check if stage changed
  const { data: current } = await serviceSupabase
    .from('service_client_applications')
    .select('stage_id, client_id, position_title')
    .eq('id', applicationId)
    .single();

  const stageChanged = current && input.stage_id && input.stage_id !== current.stage_id;

  const { error } = await serviceSupabase
    .from('service_client_applications')
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq('id', applicationId);
  if (error) throw new Error(error.message);

  // Log stage change to history
  if (stageChanged && current) {
    await logApplicationHistory({
      application_id: applicationId,
      from_stage_id: current.stage_id,
      to_stage_id: input.stage_id!,
      change_reason: 'Schimbare etapă manuală',
    });

    // Log to client history
    const toStage = await getApplicationStage(input.stage_id!);
    await logHistory(current.client_id, 'Etapă aplicatie schimbată', `${current.position_title}: ${toStage?.name}`);
  }
}

export async function deleteClientApplication(applicationId: string): Promise<void> {
  const { error } = await serviceSupabase
    .from('service_client_applications')
    .delete()
    .eq('id', applicationId);
  if (error) throw new Error(error.message);
}

export async function setApplicationStage(applicationId: string, stageId: string, reason?: string): Promise<void> {
  const { data: current } = await serviceSupabase
    .from('service_client_applications')
    .select('stage_id, client_id, position_title')
    .eq('id', applicationId)
    .single();

  if (!current) throw new Error('Aplicatia nu a fost gasita');

  const { error } = await serviceSupabase
    .from('service_client_applications')
    .update({ stage_id: stageId, updated_at: new Date().toISOString() })
    .eq('id', applicationId);
  if (error) throw new Error(error.message);

  // Log history
  await logApplicationHistory({
    application_id: applicationId,
    from_stage_id: current.stage_id,
    to_stage_id: stageId,
    change_reason: reason || 'Schimbare etapă',
  });

  // Log to client history
  const toStage = await getApplicationStage(stageId);
  await logHistory(current.client_id, 'Etapă aplicatie schimbată', `${current.position_title}: ${toStage?.name}`);
}

// ============================================================================
// APPLICATION HISTORY
// ============================================================================

export async function listApplicationHistory(applicationId: string): Promise<ServiceApplicationHistory[]> {
  const { data, error } = await serviceSupabase
    .from('service_application_history')
    .select(`
      *,
      from_stage:service_application_stages!service_application_history_from_stage_id_fkey(*),
      to_stage:service_application_stages!service_application_history_to_stage_id_fkey(*)
    `)
    .eq('application_id', applicationId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function logApplicationHistory(input: CreateApplicationHistoryInput): Promise<string> {
  const { data, error } = await serviceSupabase
    .from('service_application_history')
    .insert({
      ...input,
      changed_by: (await serviceSupabase.auth.getUser()).data.user?.id,
    })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  return data.id;
}

// ============================================================================
// APPLICATION DOCUMENTS
// ============================================================================

export async function listApplicationDocuments(applicationId: string): Promise<ServiceApplicationDocument[]> {
  const { data, error } = await serviceSupabase
    .from('service_application_documents')
    .select('*')
    .eq('application_id', applicationId)
    .order('uploaded_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data || [];
}

export async function createApplicationDocument(input: CreateApplicationDocumentInput): Promise<string> {
  const { data, error } = await serviceSupabase
    .from('service_application_documents')
    .insert(input)
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  return data.id;
}

export async function deleteApplicationDocument(documentId: string): Promise<void> {
  const { error } = await serviceSupabase
    .from('service_application_documents')
    .delete()
    .eq('id', documentId);
  if (error) throw new Error(error.message);
}

// ============================================================================
// UTILITIES
// ============================================================================

export function getStageColor(stage: ServiceApplicationStage | null): string {
  return stage?.color || '#6e7681';
}

export function getStageTextColor(stage: ServiceApplicationStage | null): string {
  return stage?.text_color || '#ffffff';
}

export function isStageFinal(stage: ServiceApplicationStage | null): boolean {
  return stage?.is_final || false;
}

export function isStagePositive(stage: ServiceApplicationStage | null): boolean {
  return stage?.is_positive || false;
}

export function getApplicationProgress(stages: ServiceApplicationStage[], currentStageId: string): number {
  const activeStages = stages.filter(s => !s.is_final);
  const currentIndex = activeStages.findIndex(s => s.id === currentStageId);
  if (currentIndex === -1) return 0;
  return Math.round(((currentIndex + 1) / activeStages.length) * 100);
}
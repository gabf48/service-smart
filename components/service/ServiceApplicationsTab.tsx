"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Briefcase, Plus, Edit, Trash2, FileText, Upload, Download, Eye, ChevronDown, ChevronUp, Clock, Mail, Phone, Globe, MapPin, Star, Award, Target, TrendingUp, AlertCircle, CheckCircle, XCircle, HelpCircle, Loader2, Filter, Calendar, Building2, File, Paperclip } from "lucide-react";
import type { ServiceClientApplication, ServiceApplicationCompany, ServiceApplicationStage, ServiceApplicationSource, CreateClientApplicationInput, UpdateClientApplicationInput, ServiceApplicationDocument, ApplicationStats, CreateApplicationDocumentInput } from "@/lib/service/types";
import {
  listClientApplications,
  listApplicationCompanies,
  listApplicationStages,
  listApplicationSources,
  getApplicationStats,
  createClientApplication,
  updateClientApplication,
  deleteClientApplication,
  setApplicationStage,
  getApplicationWithDetails,
  createApplicationCompany,
} from "@/lib/service/application";
import { ServiceApplicationForm } from "./ServiceApplicationForm";
import { ServiceApplicationHistory } from "./ServiceApplicationHistory";
import { ServiceApplicationStats } from "./ServiceApplicationStats";
import { ServiceApplicationDocumentManager } from "./ServiceApplicationDocumentManager";

interface ServiceApplicationsTabProps {
  client: { id: string; name: string };
  editMode: boolean;
}

export function ServiceApplicationsTab({ client, editMode }: ServiceApplicationsTabProps) {
  const [applications, setApplications] = useState<ServiceClientApplication[]>([]);
  const [companies, setCompanies] = useState<ServiceApplicationCompany[]>([]);
  const [stages, setStages] = useState<ServiceApplicationStage[]>([]);
  const [sources, setSources] = useState<ServiceApplicationSource[]>([]);
  const [stats, setStats] = useState<ApplicationStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingApplication, setEditingApplication] = useState<ServiceClientApplication | null>(null);
  const [selectedApplication, setSelectedApplication] = useState<ServiceClientApplication | null>(null);
  const [filterStage, setFilterStage] = useState<string>("all");
  const [filterSource, setFilterSource] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"date_desc" | "date_asc" | "company" | "stage">("date_desc");
  const companiesRevision = useRef(0);

  const fetchData = useCallback(async () => {
    const revisionAtStart = companiesRevision.current;
    try {
      setLoading(true);
      setError(null);
      const [apps, comps, stgs, srcs, sts] = await Promise.all([
        listClientApplications(client.id),
        listApplicationCompanies(),
        listApplicationStages(),
        listApplicationSources(),
        getApplicationStats(client.id),
      ]);
      setApplications(apps);
      if (companiesRevision.current === revisionAtStart) {
        setCompanies(comps);
      }
      setStages(stgs);
      setSources(srcs);
      setStats(sts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Eroare la încărcarea datelor");
    } finally {
      setLoading(false);
    }
  }, [client.id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSubmitForm = async (data: CreateClientApplicationInput | { id: string } & UpdateClientApplicationInput) => {
    try {
      if ('id' in data) {
        // Update mode
        const { id, ...updateData } = data;
        await updateClientApplication(id, updateData);
        const updated = await getApplicationWithDetails(id);
        if (updated) {
          setApplications(prev => prev.map(a => a.id === id ? updated : a));
        }
        setEditingApplication(null);
      } else {
        // Create mode
        const newApp = await createClientApplication(data);
        setApplications(prev => [newApp, ...prev]);
        setShowForm(false);
      }
      fetchData(); // Refresh stats
    } catch (err) {
      throw err;
    }
  };

  const handleDeleteApplication = async (id: string) => {
    if (!confirm("Ești sigur că vrei să ștergi această aplicație? Toate documentele și istoricul vor fi șterse.")) return;
    try {
      await deleteClientApplication(id);
      setApplications(prev => prev.filter(a => a.id !== id));
      fetchData();
    } catch (err) {
      throw err;
    }
  };

  const handleStageChange = async (applicationId: string, newStageId: string, notes?: string) => {
    try {
      await setApplicationStage(applicationId, newStageId, notes);
      const updated = await getApplicationWithDetails(applicationId);
      if (updated) {
        setApplications(prev => prev.map(a => a.id === applicationId ? updated : a));
        if (selectedApplication?.id === applicationId) {
          setSelectedApplication(updated);
        }
      }
      fetchData();
    } catch (err) {
      throw err;
    }
  };

  const filteredApplications = applications
    .filter(app => filterStage === "all" || app.stage_id === filterStage)
    .filter(app => filterSource === "all" || app.source_id === filterSource)
    .sort((a, b) => {
      switch (sortBy) {
        case "date_asc":
          return new Date(a.applied_date).getTime() - new Date(b.applied_date).getTime();
        case "date_desc":
          return new Date(b.applied_date).getTime() - new Date(a.applied_date).getTime();
        case "company":
          return (a.company?.name || "").localeCompare(b.company?.name || "");
        case "stage":
          return (a.stage?.name || "").localeCompare(b.stage?.name || "");
        default:
          return 0;
      }
    });

  const getStageColor = (stage?: ServiceApplicationStage) => {
    if (!stage) return "bg-gray-500";
    switch (stage.color) {
      case "blue": return "bg-blue-500";
      case "green": return "bg-green-500";
      case "yellow": return "bg-yellow-500";
      case "orange": return "bg-orange-500";
      case "red": return "bg-red-500";
      case "purple": return "bg-purple-500";
      case "gray": return "bg-gray-500";
      default: return "bg-gray-500";
    }
  };

  const getStageBadge = (stage?: ServiceApplicationStage) => {
    if (!stage) return null;
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStageColor(stage)} text-white`}>
        {stage.name}
      </span>
    );
  };

  const getSourceBadge = (source?: ServiceApplicationSource) => {
    if (!source) return null;
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-700 text-gray-300 border border-gray-600">
        {source.icon} {source.name}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 text-center">
        <AlertCircle className="w-8 h-8 text-red-500 mx-auto mb-2" />
        <p className="text-red-400">{error}</p>
        <button onClick={fetchData} className="mt-2 text-blue-400 hover:underline">Reîncearcă</button>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-6" data-testid="service-applications-tab">
      {/* Stats Overview */}
      <ServiceApplicationStats stats={stats} />

      {/* Filters and Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          <select
            value={filterStage}
            onChange={e => setFilterStage(e.target.value)}
            className="px-3 py-1.5 text-sm bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">Toate stadiile</option>
            {stages.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <select
            value={filterSource}
            onChange={e => setFilterSource(e.target.value)}
            className="px-3 py-1.5 text-sm bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">Toate sursele</option>
            {sources.map(s => (
              <option key={s.id} value={s.id}>{s.icon} {s.name}</option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as typeof sortBy)}
            className="px-3 py-1.5 text-sm bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="date_desc">Cele mai recente</option>
            <option value="date_asc">Cele mai vechi</option>
            <option value="company">Companie (A-Z)</option>
            <option value="stage">Stadiu</option>
          </select>
        </div>

        {editMode && (
          <button
            onClick={() => { setEditingApplication(null); setShowForm(true); }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            Adaugă aplicație
          </button>
        )}
      </div>

      {/* Application Form Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-gray-900 rounded-xl border border-gray-700 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <ServiceApplicationForm
              mode={editingApplication ? "edit" : "create"}
              initialData={editingApplication || undefined}
              companies={companies}
              stages={stages}
              sources={sources}
              clientId={client.id}
              onSubmit={handleSubmitForm}
              onCancel={() => { setShowForm(false); setEditingApplication(null); }}
              onCompanyCreated={(newCompany) => {
                companiesRevision.current += 1;
                setCompanies(prev => [newCompany, ...prev]);
              }}
            />
          </div>
        </div>
      )}

      {/* Application Detail Modal */}
      {selectedApplication && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-gray-900 rounded-xl border border-gray-700 w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-start justify-between mb-6">
                <div>
                  <h3 className="text-xl font-semibold text-white">{selectedApplication.company?.name || "Companie necunoscută"}</h3>
                  <p className="text-gray-400 mt-1">{selectedApplication.position_title}</p>
                </div>
                <button
                  onClick={() => setSelectedApplication(null)}
                  className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
                >
                  ✕
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div>
                  <label className="text-xs text-gray-500 uppercase tracking-wider">Stadiu</label>
                  <div className="mt-1">{getStageBadge(selectedApplication.stage)}</div>
                </div>
                <div>
                  <label className="text-xs text-gray-500 uppercase tracking-wider">Sursă</label>
                  <div className="mt-1">{getSourceBadge(selectedApplication.source)}</div>
                </div>
                <div>
                  <label className="text-xs text-gray-500 uppercase tracking-wider">Data aplicării</label>
                  <p className="mt-1 text-white">{new Date(selectedApplication.applied_date).toLocaleDateString("ro-RO")}</p>
                </div>
                <div>
                  <label className="text-xs text-gray-500 uppercase tracking-wider">Salariu estimat</label>
                  <p className="mt-1 text-white">
                    {selectedApplication.salary_expectation_min || selectedApplication.salary_expectation_max
                      ? `${selectedApplication.salary_expectation_min ? selectedApplication.salary_expectation_min.toLocaleString() : "?"} - ${selectedApplication.salary_expectation_max ? selectedApplication.salary_expectation_max.toLocaleString() : "?"} RON`
                      : "Nespecificat"}
                  </p>
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs text-gray-500 uppercase tracking-wider">Link aplicație</label>
                  {selectedApplication.job_url && (
                    <a href={selectedApplication.job_url} target="_blank" rel="noopener noreferrer" className="mt-1 text-blue-400 hover:underline flex items-center gap-1">
                      <Globe className="w-4 h-4" /> {selectedApplication.job_url}
                    </a>
                  )}
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs text-gray-500 uppercase tracking-wider">Contact</label>
                  <div className="mt-1 space-y-1 text-white text-sm">
                    {selectedApplication.contact_person && <p><strong>Nume:</strong> {selectedApplication.contact_person}</p>}
                    {selectedApplication.contact_email && <p><Mail className="w-3 h-3 inline" /> {selectedApplication.contact_email}</p>}
                    {selectedApplication.contact_phone && <p><Phone className="w-3 h-3 inline" /> {selectedApplication.contact_phone}</p>}
                  </div>
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs text-gray-500 uppercase tracking-wider">Notițe</label>
                  <p className="mt-1 text-white whitespace-pre-wrap">{selectedApplication.notes || "Fără notițe"}</p>
                </div>
              </div>

              {/* Stage Change */}
              {editMode && (
                <div className="border-t border-gray-700 pt-4 mb-4">
                  <h4 className="font-medium text-white mb-3">Schimbă stadiul</h4>
                  <div className="flex flex-wrap gap-2">
                    {stages.map(stage => (
                      <button
                        key={stage.id}
                        onClick={() => handleStageChange(selectedApplication.id, stage.id)}
                        disabled={selectedApplication.stage_id === stage.id}
                        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${getStageColor(stage).replace("bg-", "bg-")} text-white ${selectedApplication.stage_id === stage.id ? "opacity-50 cursor-not-allowed" : "hover:opacity-80"}`}
                      >
                        {stage.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* History Timeline */}
              <ServiceApplicationHistory applicationId={selectedApplication.id} clientId={client.id} editMode={editMode} stages={stages} />

              {/* Documents */}
              <ServiceApplicationDocumentManager
                applicationId={selectedApplication.id}
                clientId={client.id}
                editMode={editMode}
              />
            </div>
          </div>
        </div>
      )}

      {/* Applications List */}
      <div className="bg-gray-900/50 rounded-xl border border-gray-700 overflow-hidden">
        {filteredApplications.length === 0 ? (
          <div className="p-12 text-center">
            <Briefcase className="w-16 h-16 text-gray-600 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-300 mb-2">Nicio aplicație găsită</h3>
            <p className="text-gray-500 mb-4">Începe să urmărești aplicațiile tale pentru joburi</p>
            {editMode && (
              <button
                onClick={() => { setEditingApplication(null); setShowForm(true); }}
                className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
              >
                Adaugă prima aplicație
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-gray-700">
            {filteredApplications.map(app => (
              <button
                key={app.id}
                onClick={() => setSelectedApplication(app)}
                className="w-full p-4 hover:bg-gray-800/50 transition-colors text-left flex items-center justify-between gap-4"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 flex-wrap">
                    <h4 className="font-medium text-white truncate">{app.company?.name || "Companie necunoscută"}</h4>
                    {getStageBadge(app.stage)}
                    {getSourceBadge(app.source)}
                  </div>
                  <p className="text-gray-400 text-sm mt-1 truncate">{app.position_title}</p>
                  <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                    <span><Calendar className="w-3 h-3 inline-block mr-1" /> {new Date(app.applied_date).toLocaleDateString("ro-RO")}</span>
                    {app.salary_expectation_min || app.salary_expectation_max ? (
                      <span>
                        <Target className="w-3 h-3 inline-block mr-1" />
                        {app.salary_expectation_min ? app.salary_expectation_min.toLocaleString() : "?"} - {app.salary_expectation_max ? app.salary_expectation_max.toLocaleString() : "?"} RON
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <ChevronDown className="w-5 h-5 text-gray-500" />
                  {editMode && (
                    <>
                      <button
                        onClick={e => { e.stopPropagation(); setEditingApplication(app); setShowForm(true); }}
                        className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
                        title="Editează"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={e => { e.stopPropagation(); handleDeleteApplication(app.id); }}
                        className="p-2 text-gray-400 hover:text-red-400 hover:bg-gray-800 rounded-lg transition-colors"
                        title="Șterge"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
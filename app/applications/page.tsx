"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Briefcase, Plus, Edit, Trash2, FileText, Upload, Download, Eye, ChevronDown, ChevronUp, Clock, Mail, Phone, Globe, MapPin, Star, Award, Target, TrendingUp, AlertCircle, CheckCircle, XCircle, HelpCircle, Loader2, Filter, Calendar, Building2, File, Paperclip, Search, RotateCcw } from "lucide-react";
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
  updateApplicationCompany,
  deleteApplicationCompany,
  deleteApplicationCompanies,
  getStageColor as getApplicationStageColor,
  getStageTextColor as getApplicationStageTextColor,
} from "@/lib/service/application";
import { listClients } from "@/lib/service/client";
import { ServiceApplicationForm } from "@/components/service/ServiceApplicationForm";
import { ServiceApplicationHistory } from "@/components/service/ServiceApplicationHistory";
import { ServiceApplicationStats } from "@/components/service/ServiceApplicationStats";
import { ServiceApplicationDocumentManager } from "@/components/service/ServiceApplicationDocumentManager";
import { CompanyForm } from "@/components/service/CompanyForm";
import { DeleteConfirmModal } from "@/components/service/DeleteConfirmModal";
import { salaryConversionsLine, SALARY_PERIOD_LABELS } from "@/lib/service/salary";
import ProtectedRoute from "@/components/ProtectedRoute";

interface ClientOption {
  id: string;
  name: string;
}

function AdminApplicationsPageContent() {
  const [applications, setApplications] = useState<ServiceClientApplication[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [companies, setCompanies] = useState<ServiceApplicationCompany[]>([]);
  const [stages, setStages] = useState<ServiceApplicationStage[]>([]);
  const [sources, setSources] = useState<ServiceApplicationSource[]>([]);
  const [stats, setStats] = useState<ApplicationStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const companiesRevision = useRef(0);

  // Filters
  const [filterStage, setFilterStage] = useState<string>("all");
  const [filterSource, setFilterSource] = useState<string>("all");
  const [filterCompany, setFilterCompany] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Modals
  const [showForm, setShowForm] = useState(false);
  const [editingApplication, setEditingApplication] = useState<ServiceClientApplication | null>(null);
  const [selectedApplication, setSelectedApplication] = useState<ServiceClientApplication | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [showDocuments, setShowDocuments] = useState(false);
  const [historyAppId, setHistoryAppId] = useState<string | null>(null);
  const [documentsAppId, setDocumentsAppId] = useState<string | null>(null);
  const [documentsClientId, setDocumentsClientId] = useState<string | null>(null);

  // Companies tab state
  const [showCompanyForm, setShowCompanyForm] = useState(false);
  const [editingCompany, setEditingCompany] = useState<ServiceApplicationCompany | null>(null);
  const [selectedCompanyIds, setSelectedCompanyIds] = useState<string[]>([]);
  const [showBulkDeleteCompanies, setShowBulkDeleteCompanies] = useState(false);
  const [deletingCompanies, setDeletingCompanies] = useState(false);

  const fetchData = useCallback(async () => {
    const revisionAtStart = companiesRevision.current;
    setLoading(true);
    try {
      const [appsData, clientsData, companiesData, stagesData, sourcesData] = await Promise.all([
        listClientApplications("all", false),
        listClients(),
        listApplicationCompanies(),
        listApplicationStages(),
        listApplicationSources(),
      ]);

      setApplications(appsData || []);
      setClients((clientsData || []).map(c => ({ id: c.id, name: c.name })));
      if (companiesRevision.current === revisionAtStart) {
        setCompanies(companiesData || []);
      }
      setStages(stagesData || []);
      setSources(sourcesData || []);
    } catch (err) {
      console.error("Failed to fetch data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const statsData = await getApplicationStats("all");
      setStats(statsData);
    } catch (err) {
      console.error("Failed to fetch stats:", err);
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    fetchStats();
  }, [fetchData, fetchStats]);

  const handleCreateApplication = async (data: CreateClientApplicationInput) => {
    try {
      const newApp = await createClientApplication(data);
      setApplications(prev => [newApp, ...prev]);
      setShowForm(false);
      fetchStats();
    } catch (err) {
      throw err;
    }
  };

  const handleUpdateApplication = async (id: string, data: UpdateClientApplicationInput) => {
    try {
      await updateClientApplication(id, data);
      const updated = await getApplicationWithDetails(id);
      if (updated) {
        setApplications(prev => prev.map(a => a.id === id ? updated : a));
      }
      setEditingApplication(null);
      fetchStats();
    } catch (err) {
      throw err;
    }
  };

  const [deleteTarget, setDeleteTarget] = useState<{ kind: "application" | "company"; id: string; name: string } | null>(null);
  const [deletingTarget, setDeletingTarget] = useState(false);

  const handleDeleteApplication = async (id: string) => {
    try {
      await deleteClientApplication(id);
      setApplications(prev => prev.filter(a => a.id !== id));
      fetchStats();
    } catch (err) {
      console.error("Failed to delete application:", err);
      alert("Eroare la ștergere");
    }
  };

  const confirmDeleteTarget = async () => {
    if (!deleteTarget || deletingTarget) return;
    setDeletingTarget(true);
    try {
      if (deleteTarget.kind === "application") {
        await handleDeleteApplication(deleteTarget.id);
      } else {
        await handleDeleteCompany(deleteTarget.id);
      }
      setDeleteTarget(null);
    } finally {
      setDeletingTarget(false);
    }
  };

  // Companies handlers
  const handleCreateCompany = async (data: { name: string; website?: string; industry?: string; size?: string; location?: string; notes?: string }) => {
    try {
      const companyId = await createApplicationCompany(data);
      companiesRevision.current += 1;
      const newCompany = await listApplicationCompanies().then(comps => comps.find(c => c.id === companyId));
      if (newCompany) {
        setCompanies(prev => [newCompany, ...prev]);
      }
      setShowCompanyForm(false);
      setEditingCompany(null);
    } catch (err) {
      console.error("Failed to create company:", err);
      throw err;
    }
  };

  const handleUpdateCompany = async (id: string, data: { name?: string; website?: string; industry?: string; size?: string; location?: string; notes?: string }) => {
    try {
      await updateApplicationCompany(id, data);
      companiesRevision.current += 1;
      setCompanies(prev => prev.map(c => c.id === id ? { ...c, ...data } : c));
      setShowCompanyForm(false);
      setEditingCompany(null);
    } catch (err) {
      console.error("Failed to update company:", err);
      throw err;
    }
  };

  const handleDeleteCompany = async (id: string) => {
    try {
      await deleteApplicationCompany(id);
      companiesRevision.current += 1;
      setCompanies(prev => prev.filter(c => c.id !== id));
    } catch (err) {
      console.error("Failed to delete company:", err);
      alert("Eroare la ștergere");
    }
  };

  const confirmBulkDeleteCompanies = async () => {
    if (selectedDeletableCompanyIds.length === 0 || deletingCompanies) return;

    setDeletingCompanies(true);
    try {
      await deleteApplicationCompanies(selectedDeletableCompanyIds);
      companiesRevision.current += 1;
      setCompanies(prev => prev.filter(company => !selectedDeletableCompanyIds.includes(company.id)));
      setSelectedCompanyIds([]);
      setShowBulkDeleteCompanies(false);
      if (selectedDeletableCompanyIds.includes(filterCompany)) {
        setFilterCompany("all");
      }
    } catch (err) {
      console.error("Failed to bulk delete companies:", err);
      alert(err instanceof Error ? `Nu s-au putut șterge companiile: ${err.message}` : "Nu s-au putut șterge companiile");
    } finally {
      setDeletingCompanies(false);
    }
  };

  const handleSubmitCompanyForm = async (data: { name: string; website?: string; industry?: string; size?: string; location?: string; notes?: string }) => {
    if (editingCompany) {
      await handleUpdateCompany(editingCompany.id, data);
    } else {
      await handleCreateCompany(data);
    }
  };

  const handleStageChange = async (applicationId: string, newStageId: string) => {
    try {
      await setApplicationStage(applicationId, newStageId);
      const updated = await getApplicationWithDetails(applicationId);
      if (updated) {
        setApplications(prev => prev.map(a => a.id === applicationId ? updated : a));
        if (selectedApplication?.id === applicationId) {
          setSelectedApplication(updated);
        }
      }
      fetchStats();
    } catch (err) {
      console.error("Failed to change stage:", err);
      alert("Eroare la schimbarea stadiului");
    }
  };

  const handleSubmitForm = async (data: CreateClientApplicationInput | { id: string } & UpdateClientApplicationInput) => {
    try {
      if ('id' in data) {
        const { id, ...updateData } = data;
        await updateClientApplication(id, updateData);
        const updated = await getApplicationWithDetails(id);
        if (updated) {
          setApplications(prev => prev.map(a => a.id === id ? updated : a));
        }
        // Ambele stări trebuie resetate: modalul e deschis pe `showForm || editingApplication`
        setEditingApplication(null);
        setShowForm(false);
      } else {
        const newApp = await createClientApplication(data);
        setApplications(prev => [newApp, ...prev]);
        setShowForm(false);
      }
      fetchStats();
    } catch (err) {
      throw err;
    }
  };

  // Doar companiile care au cel puțin o aplicație apar în filtru
  const companyOptions = (() => {
    const map = new Map<string, string>();
    for (const a of applications) {
      if (!a.company_id) continue;
      const name = a.company?.name || companies.find(c => c.id === a.company_id)?.name;
      if (name) map.set(a.company_id, name);
    }
    return Array.from(map, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  })();

  const filteredApplications = applications.filter(app => {
    if (filterStage !== "all" && app.stage_id !== filterStage) return false;
    if (filterSource !== "all" && app.source_id !== filterSource) return false;
    if (filterCompany !== "all" && app.company_id !== filterCompany) return false;
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const matchesCompany = app.company?.name?.toLowerCase().includes(query);
      const matchesPosition = app.position_title?.toLowerCase().includes(query);
      const matchesClient = app.client_id && clients.find(c => c.id === app.client_id)?.name.toLowerCase().includes(query);
      if (!matchesCompany && !matchesPosition && !matchesClient) return false;
    }
    return true;
  });

  const selectableCompanyIds = companies
    .filter(company => !applications.some(application => application.company_id === company.id))
    .map(company => company.id);
  const selectedDeletableCompanyIds = selectedCompanyIds.filter(id => selectableCompanyIds.includes(id));

  const getStageBadge = (stage?: ServiceApplicationStage) => {
    if (!stage) return null;
    return (
      <span
        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
        style={{
          backgroundColor: getApplicationStageColor(stage),
          color: getApplicationStageTextColor(stage),
        }}
      >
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

  const getClientName = (clientId: string) => {
    return clients.find(c => c.id === clientId)?.name || "Client necunoscut";
  };

  const [activeTab, setActiveTab] = useState<"applications" | "companies">("applications");

  return (
    <div className="min-h-screen bg-gray-950 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Briefcase className="w-7 h-7 text-blue-400" />
            Aplicații Job - Admin
          </h1>
          <p className="text-gray-400 mt-1">
            {activeTab === "applications"
              ? "Gestionează aplicațiile la job-uri"
              : "Gestionează companiile pentru aplicații"}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Tab Switcher */}
          <div className="flex bg-gray-800 rounded-lg p-1">
            <button
              onClick={() => setActiveTab("applications")}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === "applications"
                  ? "bg-blue-600 text-white"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              Aplicații
            </button>
            <button
              onClick={() => setActiveTab("companies")}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === "companies"
                  ? "bg-blue-600 text-white"
                : "text-gray-400 hover:text-white"
              }`}
            >
              Companii
            </button>
          </div>
          {activeTab === "applications" && (
            <button
              onClick={() => { setEditingApplication(null); setShowForm(true); }}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium text-white transition-colors flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Aplicatie nouă
            </button>
          )}
          {activeTab === "companies" && (
            <div className="flex items-center gap-2">
              {selectedDeletableCompanyIds.length > 0 && (
                <button
                  onClick={() => setShowBulkDeleteCompanies(true)}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg font-medium text-white transition-colors flex items-center gap-2"
                >
                  <Trash2 className="w-4 h-4" /> Șterge companiile selectate ({selectedDeletableCompanyIds.length})
                </button>
              )}
              <button
                onClick={() => { setEditingCompany(null); setShowCompanyForm(true); }}
                className="px-4 py-2 bg-green-600 hover:bg-green-700 rounded-lg font-medium text-white transition-colors flex items-center gap-2"
              >
                <Plus className="w-4 h-4" /> Companie nouă
              </button>
            </div>
          )}
        </div>
      </div>

      {activeTab === "applications" && (
        <>
          {/* Stats */}
          <ServiceApplicationStats stats={stats} />

          {/* Filters */}
      <div className="bg-gray-900/50 rounded-xl border border-gray-700 p-4 mb-6">
        <div className="flex flex-wrap gap-4 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="sr-only">Caută</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="text"
                placeholder="🔎 Caută companie, poziție, client..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="min-w-[180px]">
            <label className="sr-only">Companie</label>
            <select
              value={filterCompany}
              onChange={e => setFilterCompany(e.target.value)}
              className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:border-blue-500 focus:outline-none"
            >
              <option value="all">Toate companiile</option>
              {companyOptions.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="min-w-[180px]">
            <label className="sr-only">Stadiu</label>
            <select
              value={filterStage}
              onChange={e => setFilterStage(e.target.value)}
              className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:border-blue-500 focus:outline-none"
            >
              <option value="all">Toate stadiile</option>
              {stages.map(s => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div className="min-w-[180px]">
            <label className="sr-only">Sursă</label>
            <select
              value={filterSource}
              onChange={e => setFilterSource(e.target.value)}
              className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:border-blue-500 focus:outline-none"
            >
              <option value="all">Toate sursele</option>
              {sources.map(s => (
                <option key={s.id} value={s.id}>{s.icon} {s.name}</option>
              ))}
            </select>
          </div>

          <button
            onClick={() => { setFilterStage("all"); setFilterSource("all"); setFilterCompany("all"); setSearchQuery(""); }}
            className="px-3 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-white transition-colors flex items-center gap-1"
            title="Resetează filtre"
          >
            <RotateCcw className="w-4 h-4" /> Reset
          </button>
        </div>
      </div>

      {/* Applications Table */}
      <div className="bg-gray-900/50 rounded-xl border border-gray-700 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-blue-500 mx-auto mb-2" />
            <p className="text-gray-400">Se încarcă aplicațiile...</p>
          </div>
        ) : filteredApplications.length === 0 ? (
          <div className="p-12 text-center text-gray-500">
            <Briefcase className="w-16 h-16 mx-auto mb-4 opacity-30" />
            <p className="text-lg">Nicio aplicație găsită</p>
            <p className="text-sm mt-1">Încearcă să modifici filtrele sau adaugă o aplicație nouă</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-700 bg-gray-900/50">
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Companie</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Poziție</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Stadiu</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Sursă</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Aplicată</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Salariu</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-400 uppercase tracking-wider">Acțiuni</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {filteredApplications.map(app => (
                  <tr
                    key={app.id}
                    className="hover:bg-gray-800/50 transition-colors cursor-pointer"
                    onClick={() => setSelectedApplication(app)}
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium text-white truncate max-w-[200px]">{app.company?.name || "—"}</div>
                    </td>
                    <td className="px-4 py-3 text-gray-300 truncate max-w-[200px]">{app.position_title}</td>
                    <td className="px-4 py-3">{getStageBadge(app.stage)}</td>
                    <td className="px-4 py-3">{getSourceBadge(app.source)}</td>
                    <td className="px-4 py-3 text-gray-400 text-sm">{new Date(app.applied_date).toLocaleDateString("ro-RO")}</td>
                    <td className="px-4 py-3 text-gray-400 text-sm">
                      {app.salary_expectation_min || app.salary_expectation_max
                        ? `${app.salary_expectation_min ? app.salary_expectation_min.toLocaleString("ro-RO") : "?"} - ${app.salary_expectation_max ? app.salary_expectation_max.toLocaleString("ro-RO") : "?"} ${app.salary_currency || "RON"}${SALARY_PERIOD_LABELS[app.salary_period] ? ` ${SALARY_PERIOD_LABELS[app.salary_period]}` : ""}`
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={e => { e.stopPropagation(); setEditingApplication(app); setShowForm(true); }}
                          className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-800 rounded transition-colors"
                          title="Editează"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={e => { e.stopPropagation(); setDeleteTarget({ kind: "application", id: app.id, name: app.company?.name || app.position_title }); }}
                          className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-gray-800 rounded transition-colors"
                          title="Șterge"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
        </>
      )}

      {activeTab === "companies" && (
        <div className="space-y-6">
          {/* Companies List */}
          <div className="bg-gray-900/50 rounded-xl border border-gray-700 overflow-hidden">
            {companies.length === 0 ? (
              <div className="p-12 text-center">
                <Building2 className="w-16 h-16 text-gray-600 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-300 mb-2">Nicio companie găsită</h3>
                <p className="text-gray-500 mb-4">Adaugă companiile la care aplică clienții</p>
                <button
                  onClick={() => { setEditingCompany(null); setShowCompanyForm(true); }}
                  className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition-colors"
                >
                  Adaugă prima companie
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-700 bg-gray-900/50">
                      <th className="px-4 py-3 text-left">
                        <input
                          type="checkbox"
                          aria-label="Selectează toate companiile fără aplicații"
                          checked={selectableCompanyIds.length > 0 && selectedDeletableCompanyIds.length === selectableCompanyIds.length}
                          onChange={event => setSelectedCompanyIds(event.target.checked ? selectableCompanyIds : [])}
                          disabled={selectableCompanyIds.length === 0}
                          className="rounded border-gray-600 bg-gray-800 text-blue-600 focus:ring-blue-500"
                        />
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Nume</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Website</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Industrie</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Locație</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Dimensiune</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Aplicații</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-400 uppercase tracking-wider">Acțiuni</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800">
                    {companies.map(company => {
                      const appsCount = applications.filter(a => a.company_id === company.id).length;
                      return (
                        <tr key={company.id} className="hover:bg-gray-800/50 transition-colors">
                          <td className="px-4 py-3">
                            <input
                              type="checkbox"
                              aria-label={`Selectează compania ${company.name}`}
                              checked={selectedDeletableCompanyIds.includes(company.id)}
                              onChange={event => setSelectedCompanyIds(prev => (
                                event.target.checked
                                  ? [...prev, company.id]
                                  : prev.filter(id => id !== company.id)
                              ))}
                              disabled={appsCount > 0}
                              title={appsCount > 0 ? "Nu poți șterge: are aplicații asociate" : undefined}
                              className="rounded border-gray-600 bg-gray-800 text-blue-600 focus:ring-blue-500 disabled:cursor-not-allowed"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-white truncate max-w-[200px]">{company.name}</div>
                          </td>
                          <td className="px-4 py-3 text-gray-400 truncate max-w-[200px]">
                            {company.website ? (
                              <a href={company.website} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">
                                {company.website}
                              </a>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="px-4 py-3 text-gray-400">{company.industry || "—"}</td>
                          <td className="px-4 py-3 text-gray-400">{company.location || "—"}</td>
                          <td className="px-4 py-3 text-gray-400">{company.size || "—"}</td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              appsCount > 0 ? "bg-blue-500/20 text-blue-400" : "bg-gray-700 text-gray-500"
                            }`}>
                              {appsCount} aplicație{appsCount !== 1 ? "i" : ""}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => { setEditingCompany(company); setShowCompanyForm(true); }}
                                className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-800 rounded transition-colors"
                                title="Editează"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => {
                                  if (appsCount > 0) {
                                    alert("Nu poți șterge această companie: are aplicații asociate");
                                    return;
                                  }
                                  setDeleteTarget({ kind: "company", id: company.id, name: company.name });
                                }}
                                disabled={appsCount > 0}
                                className={`p-1.5 rounded transition-colors ${
                                  appsCount > 0
                                    ? "text-gray-500 cursor-not-allowed"
                                    : "text-gray-400 hover:text-red-400 hover:bg-gray-800"
                                }`}
                                title={appsCount > 0 ? "Nu poți șterge: are aplicații asociate" : "Șterge"}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create/Edit Application Modal */}
      {(showForm || editingApplication) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-gray-900 rounded-xl border border-gray-700 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <ServiceApplicationForm
              mode={editingApplication ? "edit" : "create"}
              initialData={editingApplication || undefined}
              companies={companies}
              stages={stages}
              sources={sources}
              clientId={editingApplication?.client_id || clients[0]?.id || ""}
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
                  aria-label="Închide detaliile aplicației"
                  className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
                >
                  <XCircle className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-2 gap-4 mb-6">
                <div>
                  <label className="text-xs text-gray-500 uppercase tracking-wider">Client</label>
                  <p className="mt-1 text-white">{getClientName(selectedApplication.client_id)}</p>
                </div>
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
                  {selectedApplication.salary_expectation_min || selectedApplication.salary_expectation_max ? (
                    <>
                      <p className="mt-1 text-white">
                        {selectedApplication.salary_expectation_min?.toLocaleString("ro-RO") ?? "?"} - {selectedApplication.salary_expectation_max?.toLocaleString("ro-RO") ?? "?"}{" "}
                        {selectedApplication.salary_currency || "RON"} ({SALARY_PERIOD_LABELS[selectedApplication.salary_period] || "/lună"})
                      </p>
                      <p className="text-xs text-gray-400 mt-1">
                        {selectedApplication.salary_expectation_min && (
                          <span className="block">Min: ≈ {salaryConversionsLine(selectedApplication.salary_expectation_min, selectedApplication.salary_period || "month", selectedApplication.salary_currency || "RON")}</span>
                        )}
                        {selectedApplication.salary_expectation_max && (
                          <span className="block">Max: ≈ {salaryConversionsLine(selectedApplication.salary_expectation_max, selectedApplication.salary_period || "month", selectedApplication.salary_currency || "RON")}</span>
                        )}
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 text-white">Nespecificat</p>
                  )}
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
                  <label className="text-xs text-gray-500 uppercase tracking-wider">Tip contract</label>
                  <p className="mt-1 text-white capitalize">{selectedApplication.contract_type?.replace("_", " ") || "—"}</p>
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs text-gray-500 uppercase tracking-wider">Modalitate de lucru</label>
                  <p className="mt-1 text-white capitalize">{selectedApplication.work_mode || "—"}</p>
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs text-gray-500 uppercase tracking-wider">Descriere job</label>
                  <p className="mt-1 text-white whitespace-pre-wrap">{selectedApplication.job_description || "Fără descriere"}</p>
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs text-gray-500 uppercase tracking-wider">Notițe</label>
                  <p className="mt-1 text-white whitespace-pre-wrap">{selectedApplication.notes || "Fără notițe"}</p>
                </div>
              </div>

              {/* History Timeline */}
              <div className="border-t border-gray-700 pt-4 mb-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium text-white flex items-center gap-2">
                    <Clock className="w-5 h-5" />
                    Istoric modificări stadiu
                  </h4>
                  <button
                    onClick={() => { setHistoryAppId(selectedApplication.id); setShowHistory(true); }}
                    className="px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors flex items-center gap-1"
                  >
                    <Clock className="w-4 h-4" /> Vezi istoric complet
                  </button>
                </div>
                <ServiceApplicationHistory applicationId={selectedApplication.id} clientId={selectedApplication.client_id} editMode={false} stages={stages} />
              </div>

              {/* Documents */}
              <div className="border-t border-gray-700 pt-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium text-white flex items-center gap-2">
                    <FileText className="w-5 h-5" />
                    Documente
                  </h4>
                  <button
                    onClick={() => { setDocumentsAppId(selectedApplication.id); setDocumentsClientId(selectedApplication.client_id); setShowDocuments(true); }}
                    className="px-3 py-1.5 text-sm bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors flex items-center gap-1"
                  >
                    <Paperclip className="w-4 h-4" /> Gestionează documente
                  </button>
                </div>
                <div className="bg-gray-800/50 rounded-lg p-4 border border-gray-700">
                  <p className="text-gray-400 text-sm">Folosește butonul de mai sus pentru a gestiona documentele (CV, scrisori de intentie, portofoliu, etc.)</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* History Modal */}
      {showHistory && historyAppId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-gray-900 rounded-xl border border-gray-700 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                  <Clock className="w-5 h-5" />
                  Istoric modificări stadiu
                </h3>
                <button
                  onClick={() => { setShowHistory(false); setHistoryAppId(null); }}
                  className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
                >
                  <XCircle className="w-5 h-5" />
                </button>
              </div>
              <ServiceApplicationHistory applicationId={historyAppId} clientId={applications.find(a => a.id === historyAppId)?.client_id || ""} editMode={false} stages={stages} />
            </div>
          </div>
        </div>
      )}

      {/* Documents Modal */}
      {showDocuments && documentsAppId && documentsClientId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-gray-900 rounded-xl border border-gray-700 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  Documente aplicație
                </h3>
                <button
                  onClick={() => { setShowDocuments(false); setDocumentsAppId(null); setDocumentsClientId(null); }}
                  className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
                >
                  <XCircle className="w-5 h-5" />
                </button>
              </div>
              <ServiceApplicationDocumentManager applicationId={documentsAppId} clientId={documentsClientId} editMode={false} />
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Company Modal */}
        {(showCompanyForm || editingCompany) && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
            <div className="bg-gray-900 rounded-xl border border-gray-700 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-semibold text-white">
                    {editingCompany ? "Editează companie" : "Companie nouă"}
                  </h2>
                  <button
                    onClick={() => { setShowCompanyForm(false); setEditingCompany(null); }}
                    className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
                  >
                    <XCircle className="w-5 h-5" />
                  </button>
                </div>
                <CompanyForm
                  mode={editingCompany ? "edit" : "create"}
                  initialData={editingCompany || undefined}
                  onSubmit={handleSubmitCompanyForm}
                  onCancel={() => { setShowCompanyForm(false); setEditingCompany(null); }}
                />
              </div>
            </div>
          </div>
        )}

      {/* Delete Confirmation Modal */}
      <DeleteConfirmModal
        show={!!deleteTarget}
        title={deleteTarget?.kind === "company" ? "Ștergere companie" : "Ștergere aplicație"}
        message={
          <>
            Ești sigur că vrei să ștergi{" "}
            {deleteTarget?.kind === "company" ? "compania" : "aplicația"}{" "}
            <strong>{deleteTarget?.name}</strong>?
            {deleteTarget?.kind === "application" && " Toate datele asociate (istoric, documente, stadiu) vor fi pierdute."}
            {" "}Această acțiune nu poate fi anulată.
          </>
        }
        confirmLabel="Șterge permanent"
        busy={deletingTarget}
        onConfirm={confirmDeleteTarget}
        onCancel={() => { if (!deletingTarget) setDeleteTarget(null); }}
        testId="application-delete-modal"
      />
      <DeleteConfirmModal
        show={showBulkDeleteCompanies}
        title="Ștergere companii"
        message={
          <>
            Ești sigur că vrei să ștergi permanent {selectedDeletableCompanyIds.length} companii selectate?
            {" "}Pot fi șterse doar companiile fără aplicații asociate. Acțiunea nu poate fi anulată.
          </>
        }
        confirmLabel={`Șterge ${selectedDeletableCompanyIds.length} companii`}
        busy={deletingCompanies}
        onConfirm={confirmBulkDeleteCompanies}
        onCancel={() => { if (!deletingCompanies) setShowBulkDeleteCompanies(false); }}
        testId="application-bulk-delete-companies-modal"
      />
    </div>
  );
}

export default function AdminApplicationsPage() {
  return (
    <ProtectedRoute role="admin" adminMenuKey="applications">
      <AdminApplicationsPageContent />
    </ProtectedRoute>
  );
}

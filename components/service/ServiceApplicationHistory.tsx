"use client";

import { useState, useEffect } from "react";
import { Clock, MessageSquare, Loader2 } from "lucide-react";
import type { ServiceApplicationHistory, CreateApplicationHistoryInput, ServiceApplicationStage } from "@/lib/service/types";
import {
  listApplicationHistory,
  logApplicationHistory,
} from "@/lib/service/application";
import { HistoryEntry } from "./ServiceApplicationHistoryEntry";

interface ServiceApplicationHistoryProps {
  applicationId: string;
  clientId: string;
  editMode: boolean;
  stages: ServiceApplicationStage[];
}

export function ServiceApplicationHistory({ applicationId, clientId, editMode, stages }: ServiceApplicationHistoryProps) {
  const [history, setHistory] = useState<ServiceApplicationHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingEntry, setEditingEntry] = useState<ServiceApplicationHistory | null>(null);
  const [formData, setFormData] = useState({
    stage_id: "",
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const fetchHistory = async () => {
    try {
      setLoading(true);
      const data = await listApplicationHistory(applicationId);
      setHistory(data);
    } catch (err) {
      console.error("Failed to fetch history:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [applicationId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.stage_id.trim()) return;

    setSubmitting(true);
    try {
      const data: CreateApplicationHistoryInput = {
        application_id: applicationId,
        to_stage_id: formData.stage_id,
        change_reason: formData.notes || undefined,
      };

      if (editingEntry) {
        // For editing, we'd need an update function - for now just recreate
        await logApplicationHistory(data);
      } else {
        await logApplicationHistory(data);
      }
      setShowForm(false);
      setEditingEntry(null);
      setFormData({ stage_id: "", notes: "" });
      fetchHistory();
    } catch (err) {
      console.error("Failed to add history:", err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Ștergi această intrare din istoric?")) return;
    // Note: delete history function not available in service yet
    console.warn("Delete history not implemented yet");
  };

  const handleEdit = (entry: ServiceApplicationHistory) => {
    setEditingEntry(entry);
    setFormData({
      stage_id: entry.to_stage_id,
      notes: entry.change_reason || "",
    });
    setShowForm(true);
  };

  const getStageColor = (color?: string) => {
    switch (color) {
      case "green": return "#22c55e";
      case "blue": return "#3b82f6";
      case "yellow": return "#eab308";
      case "orange": return "#f97316";
      case "red": return "#ef4444";
      case "purple": return "#a855f7";
      default: return "#6b7280";
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="border-t border-gray-700 pt-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-medium text-white flex items-center gap-2">
          <Clock className="w-5 h-5" />
          Istoric modificări stadiu
        </h3>
        {editMode && (
          <button
            onClick={() => { setEditingEntry(null); setFormData({ stage_id: "", notes: "" }); setShowForm(true); }}
            className="px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors flex items-center gap-1"
          >
            <MessageSquare className="w-4 h-4" /> Adaugă notiță
          </button>
        )}
      </div>

      {showForm && (
        <div className="bg-gray-800/50 rounded-lg p-4 mb-4">
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-300 mb-1">Stadiu nou</label>
                <select
                  value={formData.stage_id}
                  onChange={e => setFormData(prev => ({ ...prev, stage_id: e.target.value }))}
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">Selectează stadiul</option>
                  {stages.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Notițe</label>
              <textarea
                value={formData.notes}
                onChange={e => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                placeholder="Detalii despre schimbarea stadiului..."
                rows={2}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => { setShowForm(false); setEditingEntry(null); }}
                className="px-3 py-1.5 text-sm bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"
              >
                Anulează
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors flex items-center gap-1"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingEntry ? "Actualizează" : "Adaugă"}
              </button>
            </div>
          </form>
        </div>
      )}

      {history.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <Clock className="w-12 h-12 mx-auto mb-2 opacity-30" />
          <p>Nicio modificare de stadiu înregistrată</p>
        </div>
      ) : (
        <div className="space-y-4">
          {history.map((entry, index) => (
            <HistoryEntry
              key={entry.id}
              entry={entry}
              index={index}
              total={history.length}
              editMode={editMode}
              stages={stages}
              onEdit={handleEdit}
              onDelete={handleDelete}
              getStageColor={getStageColor}
            />
          ))}
        </div>
      )}
    </div>
  );
}
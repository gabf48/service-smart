"use client";

import React, { useState, useMemo } from "react";
import type { ClientListItem, ServiceStatus } from "@/lib/service/types";
import { formatMoney, getStatusBadgeStyle } from "@/lib/service/utils";
import { deleteClientsBulk } from "@/lib/service/client-bulk";

type SortField = 'name' | 'status_name' | 'phone' | 'model' | 'ai_link' | 'total_income' | 'total_expense' | 'profit' | 'created_at' | 'updated_at';
type SortDirection = 'asc' | 'desc';

interface ClientListProps {
  clients: ClientListItem[];
  loading: boolean;
  statuses: ServiceStatus[];
  onClientSelect: (clientId: string) => void;
  onClientStatusChange: (clientId: string, newStatusId: string) => void;
  onClientDelete: (clientId: string) => Promise<void>;
  onClientsBulkDeleted?: () => void;
}

const SORTABLE_FIELDS: SortField[] = ['name', 'status_name', 'phone', 'model', 'ai_link', 'total_income', 'total_expense', 'profit', 'created_at', 'updated_at'];

function getSortValue(client: ClientListItem, field: SortField): string | number {
  switch (field) {
    case 'name':
      return client.name.toLowerCase();
    case 'status_name': {
      const primary = getPrimaryDeviceStatus(client);
      return (primary?.status_name || 'Fără status').toLowerCase();
    }
    case 'phone':
      return client.phone;
    case 'model':
      return getPrimaryDeviceStatus(client) ? (client.device_statuses?.[0]?.model || '').toLowerCase() : (client.devices || '').toLowerCase();
    case 'ai_link':
      return getPrimaryDeviceStatus(client) ? (client.device_statuses?.[0]?.ai_discussion_link || '').toLowerCase() : '';
    case 'total_income':
      return client.total_income || 0;
    case 'total_expense':
      return client.total_expense || 0;
    case 'profit':
      return client.profit || 0;
    case 'created_at':
      return client.created_at || '';
    case 'updated_at':
      return client.updated_at || '';
    default:
      return '';
  }
}

function getPrimaryDeviceStatus(client: ClientListItem): { status_name: string; status_color: string } | null {
  const deviceStatuses = client.device_statuses || [];
  if (deviceStatuses.length === 0) return null;

  // Find first non-finalized status
  const nonFinalized = deviceStatuses.find(ds =>
    ds.status_name && !ds.status_name.toLowerCase().includes('finalizat') &&
    !ds.status_name.toLowerCase().includes('anulat')
  );

  const primary = nonFinalized || deviceStatuses[0];
  return {
    status_name: primary.status_name || 'Fără status',
    status_color: primary.status_color || '#8b949e',
  };
}

function renderStatusBadge(statusName: string, statusColor: string) {
  return (
    <span className="px-2 py-1 text-xs rounded-full font-semibold text-center" style={getStatusBadgeStyle(statusColor)}>
      {statusName}
    </span>
  );
}

export function ClientList({
  clients,
  loading,
  statuses,
  onClientSelect,
  onClientStatusChange,
  onClientDelete,
  onClientsBulkDeleted,
}: ClientListProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [expandedClients, setExpandedClients] = useState<Set<string>>(new Set());
  const [sortField, setSortField] = useState<SortField>('updated_at');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [selectedClientIds, setSelectedClientIds] = useState<string[]>([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  // Custom Confirmation Modal state
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: () => {},
  });

  const executeDelete = async (clientId: string) => {
    setDeletingId(clientId);
    try {
      await onClientDelete(clientId);
      setSelectedClientIds(prev => prev.filter(id => id !== clientId));
    } finally {
      setDeletingId(null);
    }
  };

  const handleDelete = (clientId: string, clientName: string) => {
    setConfirmModal({
      isOpen: true,
      title: "Șterge Client",
      message: `Ești sigur că vrei să ștergi clientul "${clientName}"? Toate datele asociate (dispozitive, poze, oferte, tranzacții) vor fi pierdute definitiv.`,
      onConfirm: () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        executeDelete(clientId);
      },
    });
  };

  const toggleSelectAll = () => {
    if (selectedClientIds.length === clients.length) {
      setSelectedClientIds([]);
    } else {
      setSelectedClientIds(clients.map(c => c.id));
    }
  };

  const toggleSelectClient = (clientId: string) => {
    setSelectedClientIds(prev =>
      prev.includes(clientId) ? prev.filter(id => id !== clientId) : [...prev, clientId]
    );
  };

  const executeBulkDelete = async () => {
    setBulkDeleting(true);
    try {
      const result = await deleteClientsBulk(selectedClientIds);

      // Keep only the clients that failed to delete selected, so they can be retried.
      setSelectedClientIds(result.failed.map((f) => f.id));

      // Reconcile the list with the server: successfully deleted clients are gone
      // from the DB, the failed ones are still there.
      if (onClientsBulkDeleted) {
        onClientsBulkDeleted();
      }

      if (result.failed.length > 0) {
        alert(`Nu s-au putut șterge ${result.failed.length} clienți. Vezi detaliile în consola browserului.`);
      }
    } catch (error) {
      console.error("Bulk delete failed:", error);
      alert("A apărut o eroare la ștergerea în masă.");
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleBulkDelete = () => {
    if (selectedClientIds.length === 0) return;
    setConfirmModal({
      isOpen: true,
      title: "Ștergere În Masă Clienți",
      message: `Ești sigur că vrei să ștergi cei ${selectedClientIds.length} clienți selectați și toate datele lor asociate?`,
      onConfirm: () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        executeBulkDelete();
      },
    });
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const toggleExpand = (clientId: string) => {
    setExpandedClients(prev => {
      const next = new Set(prev);
      if (next.has(clientId)) next.delete(clientId);
      else next.add(clientId);
      return next;
    });
  };

  const isExpanded = (clientId: string) => expandedClients.has(clientId);

  // Sort clients
  const sortedClients = useMemo(() => {
    return [...clients].sort((a, b) => {
      const aVal = getSortValue(a, sortField);
      const bVal = getSortValue(b, sortField);

      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [clients, sortField, sortDirection]);

  const getSortIcon = (field: SortField) => {
    if (sortField !== field) return '⇅';
    return sortDirection === 'asc' ? '↑' : '↓';
  };

  const getSortHeaderClass = (field: SortField) => {
    const base = 'px-3 py-2 cursor-pointer select-none hover:bg-gray-800 transition-colors';
    if (sortField === field) return `${base} text-blue-300`;
    return `${base} text-gray-400`;
  };

  return (
    <div className="w-full space-y-4">
      {selectedClientIds.length > 0 && (
        <div className="flex items-center justify-between bg-gray-900 border border-red-500/30 px-4 py-3 rounded-xl shadow-lg">
          <span className="text-sm text-gray-300 font-medium">
            {selectedClientIds.length} clienți selectați
          </span>
          <button
            onClick={handleBulkDelete}
            disabled={bulkDeleting}
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-50 transition-colors shadow-lg shadow-red-600/20"
          >
            <span>🗑️</span>
            <span>{bulkDeleting ? "Se șterg..." : `Șterge selectat (${selectedClientIds.length})`}</span>
          </button>
        </div>
      )}

      {/* Table */}
      {loading ? (
        <div className="py-8 text-center text-gray-500">Se încarcă...</div>
      ) : clients.length === 0 ? (
        <div className="py-8 text-center text-gray-500">Nu există clienți care să corespundă filtrelor.</div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-700 w-full">
          <table className="w-full text-sm min-w-[1050px]">
            <thead className="bg-gray-900/50">
              <tr className="text-left">
                <th className="px-3 py-2 w-10">
                  <input
                    type="checkbox"
                    checked={clients.length > 0 && selectedClientIds.length === clients.length}
                    onChange={toggleSelectAll}
                    className="h-4 w-4 rounded border-gray-700 bg-gray-800 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                </th>
                <th className={getSortHeaderClass('name')} onClick={() => handleSort('name')}>
                  <div className="flex items-center gap-1">Client {getSortIcon('name')}</div>
                </th>
                <th className={getSortHeaderClass('status_name')} onClick={() => handleSort('status_name')}>
                  <div className="flex items-center gap-1 justify-center">Status {getSortIcon('status_name')}</div>
                </th>
                <th className={getSortHeaderClass('phone')} onClick={() => handleSort('phone')}>
                  <div className="flex items-center gap-1">Telefon {getSortIcon('phone')}</div>
                </th>
                <th className={getSortHeaderClass('model')} onClick={() => handleSort('model')}>
                  <div className="flex items-center gap-1">Dispozitiv {getSortIcon('model')}</div>
                </th>
                <th className={getSortHeaderClass('ai_link')} onClick={() => handleSort('ai_link')}>
                  <div className="flex items-center gap-1">Link AI {getSortIcon('ai_link')}</div>
                </th>
                <th className={getSortHeaderClass('total_income')} onClick={() => handleSort('total_income')}>
                  <div className="flex items-center gap-1 justify-end">Încasat {getSortIcon('total_income')}</div>
                </th>
                <th className={getSortHeaderClass('total_expense')} onClick={() => handleSort('total_expense')}>
                  <div className="flex items-center gap-1 justify-end">Cheltuit {getSortIcon('total_expense')}</div>
                </th>
                <th className={getSortHeaderClass('profit')} onClick={() => handleSort('profit')}>
                  <div className="flex items-center gap-1 justify-end">Profit {getSortIcon('profit')}</div>
                </th>
                <th className={getSortHeaderClass('created_at')} onClick={() => handleSort('created_at')}>
                  <div className="flex items-center gap-1">Creat {getSortIcon('created_at')}</div>
                </th>
                <th className={getSortHeaderClass('updated_at')} onClick={() => handleSort('updated_at')}>
                  <div className="flex items-center gap-1">Actualizat {getSortIcon('updated_at')}</div>
                </th>
                <th className="px-3 py-2 text-center">Acțiuni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {sortedClients.map((c) => {
                const deviceStatuses = c.device_statuses || [];
                const primaryStatus = getPrimaryDeviceStatus(c);
                const hasMultipleDevices = deviceStatuses.length > 1;
                const expanded = isExpanded(c.id);
                const isSelected = selectedClientIds.includes(c.id);

                return (
                  <React.Fragment key={c.id}>
                    {/* Main client row */}
                    <tr
                      key={c.id}
                      data-testid={`service-client-row-${c.id}`}
                      className={`hover:bg-gray-800/50 ${isSelected ? 'bg-gray-800/70' : ''} ${hasMultipleDevices ? 'cursor-pointer' : ''}`}
                      onClick={() => onClientSelect(c.id)}
                    >
                      <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectClient(c.id)}
                          className="h-4 w-4 rounded border-gray-700 bg-gray-800 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                      </td>
                      <td className="px-3 py-2 font-medium">
                        <div className="flex items-center gap-2">
                          {hasMultipleDevices && (
                            <span
                              data-testid={`service-client-expand-${c.id}`}
                              className={`text-gray-400 transition-transform cursor-pointer ${expanded ? 'rotate-90' : ''}`}
                              onClick={(e) => { e.stopPropagation(); toggleExpand(c.id); }}
                            >
                              ▶
                            </span>
                          )}
                          <span data-testid={`service-client-name-${c.id}`} onClick={(e) => { e.stopPropagation(); onClientSelect(c.id); }} className="cursor-pointer">{c.name}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-center" data-testid={`service-client-status-${c.id}`}>
                        {primaryStatus ? renderStatusBadge(primaryStatus.status_name, primaryStatus.status_color) : renderStatusBadge('Fără status', '#8b949e')}
                      </td>
                      <td className="px-3 py-2 text-gray-300" data-testid={`service-client-phone-${c.id}`}>{c.phone}</td>
                      <td className="px-3 py-2 text-gray-400 max-w-xs truncate" data-testid={`service-client-device-${c.id}`}>
                        {primaryStatus ? deviceStatuses[0]?.model || '—' : c.devices}
                      </td>
                      <td className="px-3 py-2 text-left max-w-xs" data-testid={`service-client-ai-link-${c.id}`}>
                        {primaryStatus && deviceStatuses[0]?.ai_discussion_link ? (
                          <a
                            href={deviceStatuses[0].ai_discussion_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-400 hover:text-blue-300 underline truncate block max-w-xs"
                            title={deviceStatuses[0].ai_discussion_link}
                          >
                            🤖 Discuție AI
                          </a>
                        ) : (
                          <span className="text-gray-500">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right text-green-400" data-testid={`service-client-income-${c.id}`}>{formatMoney(c.total_income)}</td>
                      <td className="px-3 py-2 text-right text-red-400" data-testid={`service-client-expense-${c.id}`}>{formatMoney(c.total_expense)}</td>
                      <td className="px-3 py-2 text-right font-bold" style={{ color: c.profit >= 0 ? "#3fb950" : "#f85149" }} data-testid={`service-client-profit-${c.id}`}>
                        {formatMoney(c.profit)}
                      </td>
                      <td className="px-3 py-2 text-gray-500 whitespace-nowrap">{c.created_at?.split("T")[0]}</td>
                      <td className="px-3 py-2 text-gray-500 whitespace-nowrap">{c.updated_at?.split("T")[0]}</td>
                      <td className="px-3 py-2 text-center">
                        <button
                          data-testid={`service-client-delete-${c.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(c.id, c.name);
                          }}
                          disabled={deletingId === c.id}
                          className="p-2 hover:bg-red-900/50 rounded-lg text-red-400 transition-colors disabled:opacity-50"
                          title="Șterge client"
                        >
                          {deletingId === c.id ? <span className="animate-spin">⟳</span> : "🗑️"}
                        </button>
                      </td>
                    </tr>

                    {/* Expanded device rows - inline table rows */}
                    {hasMultipleDevices && expanded && deviceStatuses.slice(1).map((ds, idx) => {
                      const deviceFinancials = c.device_financials?.[ds.id] || { income: 0, expense: 0, profit: 0 };
                      const fullDeviceStatus = deviceStatuses.find(d => d.id === ds.id);
                      return (
                        <tr key={`${c.id}-device-${ds.id || idx}`} data-testid={`service-client-device-row-${c.id}-${ds.id || idx}`} className="bg-gray-800/30 hover:bg-gray-800/50 transition-colors">
                          <td className="px-3 py-2"></td>
                          <td className="px-3 py-2 pl-10 text-gray-400 text-sm"></td>
                          <td className="px-3 py-2 text-center" data-testid={`service-device-status-${ds.id || idx}`}>
                            {renderStatusBadge(ds.status_name || 'Fără status', ds.status_color || '#8b949e')}
                          </td>
                          <td className="px-3 py-2 text-gray-500 text-sm"></td>
                          <td className="px-3 py-2 font-medium text-white" data-testid={`service-device-model-${ds.id || idx}`}>{ds.model}</td>
                          <td className="px-3 py-2 text-left max-w-xs" data-testid={`service-device-ai-link-${ds.id || idx}`}>
                            {fullDeviceStatus?.ai_discussion_link ? (
                              <a
                                href={fullDeviceStatus.ai_discussion_link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-400 hover:text-blue-300 underline truncate block max-w-xs"
                                title={fullDeviceStatus.ai_discussion_link}
                              >
                                🤖 Discuție AI
                              </a>
                            ) : (
                              <span className="text-gray-500">—</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right text-green-400" data-testid={`service-device-income-${ds.id || idx}`}>{formatMoney(deviceFinancials.income)}</td>
                          <td className="px-3 py-2 text-right text-red-400" data-testid={`service-device-expense-${ds.id || idx}`}>{formatMoney(deviceFinancials.expense)}</td>
                          <td className="px-3 py-2 text-right font-bold" style={{ color: deviceFinancials.profit >= 0 ? "#3fb950" : "#f85149" }} data-testid={`service-device-profit-${ds.id || idx}`}>
                            {formatMoney(deviceFinancials.profit)}
                          </td>
                          <td className="px-3 py-2 text-gray-500"></td>
                          <td className="px-3 py-2 text-gray-500"></td>
                          <td className="px-3 py-2 text-center"></td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Custom Confirmation Modal */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-gray-700 bg-gray-900/95 backdrop-blur-xl p-6 shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-10 w-10 rounded-full bg-red-500/20 flex items-center justify-center text-red-400 text-lg">
                ⚠️
              </div>
              <h3 className="text-xl font-bold text-white">{confirmModal.title}</h3>
            </div>
            <p className="text-gray-300 mb-6 text-sm leading-relaxed">{confirmModal.message}</p>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
                className="flex-1 rounded-xl bg-gray-800 px-4 py-3 text-white font-medium hover:bg-gray-700 transition-colors"
              >
                Anulează
              </button>
              <button
                onClick={confirmModal.onConfirm}
                className="flex-1 rounded-xl bg-red-600 px-4 py-3 text-white font-medium hover:bg-red-500 transition-colors shadow-lg shadow-red-600/30"
              >
                Confirmă Ștergerea
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

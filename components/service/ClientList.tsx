"use client";

import React, { useState, useMemo } from "react";
import type { ClientListItem, ServiceStatus } from "@/lib/service/types";
import { formatMoney, getStatusBadgeStyle } from "@/lib/service/utils";

type SortField = 'name' | 'status_name' | 'phone' | 'model' | 'ai_link' | 'total_income' | 'total_expense' | 'profit' | 'created_at' | 'updated_at';
type SortDirection = 'asc' | 'desc';

interface ClientListProps {
  clients: ClientListItem[];
  loading: boolean;
  statuses: ServiceStatus[];
  onClientSelect: (clientId: string) => void;
  onClientStatusChange: (clientId: string, newStatusId: string) => void;
  onClientDelete: (clientId: string) => Promise<void>;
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
}: ClientListProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [expandedClients, setExpandedClients] = useState<Set<string>>(new Set());
  const [sortField, setSortField] = useState<SortField>('updated_at');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const handleDelete = async (clientId: string, clientName: string) => {
    if (!confirm(`Ștergi clientul "${clientName}"? Toate datele asociate vor fi pierdute.`)) return;

    setDeletingId(clientId);
    try {
      await onClientDelete(clientId);
    } finally {
      setDeletingId(null);
    }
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
    <div className="w-full">
      {/* Table */}
      {loading ? (
        <div className="py-8 text-center text-gray-500">Se încarcă...</div>
      ) : clients.length === 0 ? (
        <div className="py-8 text-center text-gray-500">Nu există clienți care să corespundă filtrelor.</div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-700 w-full">
          <table className="w-full text-sm min-w-[1000px]">
            <thead className="bg-gray-900/50">
              <tr className="text-left">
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

                return (
                  <React.Fragment key={c.id}>
                    {/* Main client row */}
                    <tr
                      key={c.id}
                      data-testid={`service-client-row-${c.id}`}
                      className={`hover:bg-gray-800/50 ${hasMultipleDevices ? 'cursor-pointer' : ''}`}
                      onClick={() => onClientSelect(c.id)}
                    >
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
                      // Find the full device status with ai_discussion_link
                      const fullDeviceStatus = deviceStatuses.find(d => d.id === ds.id);
                      return (
                        <tr key={`${c.id}-device-${ds.id || idx}`} data-testid={`service-client-device-row-${c.id}-${ds.id || idx}`} className="bg-gray-800/30 hover:bg-gray-800/50 transition-colors">
                          <td className="px-3 py-2 pl-10 text-gray-400 text-sm"></td>
                          <td className="px-3 py-2 text-center" data-testid={`service-device-status-${ds.id || idx}`}>
                            {renderStatusBadge(ds.status_name || 'Fără status', ds.status_color || '#8b949e')}
                          </td>
                          <td className="px-3 py-2 text-gray-500 text-sm"></td>
                          <td className="px-3 py-2 text-gray-400 font-medium text-white" data-testid={`service-device-model-${ds.id || idx}`}>{ds.model}</td>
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
    </div>
  );
}
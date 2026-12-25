"use client";

import { AdminContactHeader } from "@/app/dashboard/admin/contact/_components/AdminContactHeader";
import { AdminContactFilters } from "@/app/dashboard/admin/contact/_components/AdminContactFilters";
import { AdminContactTable } from "@/app/dashboard/admin/contact/_components/AdminContactTable";
import { AdminContactNotice } from "@/app/dashboard/admin/contact/_components/AdminContactNotice";
import { AdminContactDetailsModal } from "@/app/dashboard/admin/contact/_components/AdminContactDetailsModal";
import { useAdminContactPage } from "@/app/dashboard/admin/contact/_hooks/useAdminContactPage";
import { useRequireAal2 } from "@/app/mfa/_hooks/useRequireAal2";
import ProtectedRoute from "@/components/ProtectedRoute";

function ContactManagementPageContent() {
  const {
    filteredItems,
    loading,
    errorMsg,
    bulkReopen,
    notice,
    search,
    setSearch,
    reasonFilter,
    setReasonFilter,
    statusFilter,
    setStatusFilter,
    selectedItem,
    setSelectedItem,
    busyId,
    loadItems,
    toggleResolved,
    selectedIds,
    toggleSelect,
    selectAllVisible,
    clearSelection,
    bulkMarkResolved,
    handleExportCsv,
  } = useAdminContactPage();

  return (
    <div className="space-bg min-h-dvh text-white" data-testid="admin-contact-page">
      <div className="mx-auto max-w-7xl space-y-6 p-6">
        <AdminContactHeader
          total={filteredItems.length}
          selectedCount={selectedIds.length}
          onRefresh={loadItems}
          onExportCsv={handleExportCsv}
          onSelectAllVisible={selectAllVisible}
          onClearSelection={clearSelection}
          onBulkMarkResolved={bulkMarkResolved}
          onBulkReopen={bulkReopen}
        />
        <AdminContactFilters
          search={search}
          setSearch={setSearch}
          reasonFilter={reasonFilter}
          setReasonFilter={setReasonFilter}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
        />

        <AdminContactNotice notice={notice} />

        {loading && <p className="text-white/70">Se încarcă mesajele...</p>}

        {errorMsg && <p className="text-red-400">{errorMsg}</p>}

        {!loading && !errorMsg && filteredItems.length > 0 && (
          <AdminContactTable
            items={filteredItems}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
            onOpenDetails={setSelectedItem}
          />
        )}

        {!loading && !errorMsg && filteredItems.length === 0 && (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-8 text-center">
            <h2 className="text-lg font-semibold text-white">
              Nu există rezultate
            </h2>
            <p className="mt-2 text-sm text-white/60">
              Încearcă să modifici căutarea sau filtrele selectate.
            </p>
          </div>
        )}

        <AdminContactDetailsModal
          item={selectedItem}
          busy={busyId === selectedItem?.id}
          onClose={() => setSelectedItem(null)}
          onToggleResolved={toggleResolved}
        />
      </div>
    </div>
  );
}

export default function ContactManagementPage() {
  const { checking } = useRequireAal2();

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center text-white">
        Se verifică accesul...
      </div>
    );
  }

  return (
    <ProtectedRoute role="admin" adminMenuKey="contact-management">
      <ContactManagementPageContent />
    </ProtectedRoute>
  );
}

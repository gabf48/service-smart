"use client";

import type { ReactNode } from "react";
import { Loader2, Trash2 } from "lucide-react";

interface DeleteConfirmModalProps {
  show: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  testId?: string;
}

export function DeleteConfirmModal({
  show,
  title,
  message,
  confirmLabel = "Șterge",
  busy = false,
  onConfirm,
  onCancel,
  testId = "delete-confirm-modal",
}: DeleteConfirmModalProps) {
  if (!show) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={busy ? undefined : onCancel}
      data-testid={testId}
    >
      <div
        className="bg-gray-900 rounded-xl border border-gray-700 p-6 max-w-md w-full shadow-2xl"
        onClick={e => e.stopPropagation()}
        data-testid={`${testId}-panel`}
      >
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-full bg-red-500/10 border border-red-500/20 shrink-0">
            <Trash2 className="w-6 h-6 text-red-400" />
          </div>
          <div className="min-w-0">
            <h3 className="text-lg font-bold text-white">{title}</h3>
            <div className="text-gray-300 mt-2 text-sm leading-relaxed">{message}</div>
          </div>
        </div>
        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={onCancel}
            disabled={busy}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 disabled:opacity-50 rounded-lg text-white transition-colors"
            data-testid={`${testId}-cancel`}
          >
            Anulare
          </button>
          <button
            onClick={onConfirm}
            disabled={busy}
            className="px-4 py-2 bg-red-600 hover:bg-red-500 disabled:opacity-60 rounded-lg text-white transition-colors flex items-center gap-2"
            data-testid={`${testId}-ok`}
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {busy ? "Se șterge..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
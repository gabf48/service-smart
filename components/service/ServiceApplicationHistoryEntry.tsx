import { Edit, Trash2 } from "lucide-react";
import type { ServiceApplicationHistory, ServiceApplicationStage } from "@/lib/service/types";

interface HistoryEntryProps {
  entry: ServiceApplicationHistory;
  index: number;
  total: number;
  editMode: boolean;
  stages: ServiceApplicationStage[];
  onEdit: (entry: ServiceApplicationHistory) => void;
  onDelete: (id: string) => void;
  getStageColor: (color?: string) => string;
}

export function HistoryEntry({
  entry,
  index,
  total,
  editMode,
  stages,
  onEdit,
  onDelete,
  getStageColor,
}: HistoryEntryProps) {
  const timelineColor = getStageColor(entry.to_stage?.color);
  const entryStyle = { "--timeline-color": timelineColor } as React.CSSProperties;

  return (
    <div
      className="relative flex gap-4 group"
      style={entryStyle}
    >
      <div className="flex flex-col items-center flex-shrink-0">
        <div
          className="w-3 h-3 rounded-full border-2 border-gray-900 z-10"
          style={{ backgroundColor: timelineColor }}
        />
        {index < total - 1 && (
          <div className="w-0.5 h-full mt-1" style={{ backgroundColor: timelineColor }} />
        )}
      </div>

      <div className="flex-1 min-w-0 bg-gray-800/50 rounded-lg p-4 border border-gray-700">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap mb-2">
              {entry.to_stage && (
                <span
                  className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium text-white"
                  style={{ backgroundColor: timelineColor }}
                >
                  {entry.to_stage.name}
                </span>
              )}
              <span className="text-xs text-gray-400">
                {new Date(entry.created_at).toLocaleString("ro-RO", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
            {entry.change_reason && (
              <p className="text-white text-sm whitespace-pre-wrap">{entry.change_reason}</p>
            )}
          </div>
          {editMode && (
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={() => onEdit(entry)}
                className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded transition-colors"
                title="Editeaza"
              >
                <Edit className="w-4 h-4" />
              </button>
              <button
                onClick={() => onDelete(entry.id)}
                className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-gray-700 rounded transition-colors"
                title="Sterge"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
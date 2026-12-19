"use client";

import { Download, Loader2 } from "lucide-react";

interface ExportButtonProps {
  isExporting: boolean;
  disabled: boolean;
  onExport: () => void;
}

export default function ExportButton({ isExporting, disabled, onExport }: ExportButtonProps) {
  return (
    <button
      type="button"
      onClick={onExport}
      disabled={disabled || isExporting}
      aria-busy={isExporting}
      title="Export up to 1,000 matching unique leads as CSV"
      className="tactile-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-df-yellow text-df-dark border-2 border-df-dark font-display text-sm font-bold shadow-brutal-sm disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
    >
      {isExporting ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <Download className="h-4 w-4" aria-hidden="true" />
      )}
      <span>{isExporting ? "Exporting..." : "Export CSV"}</span>
    </button>
  );
}

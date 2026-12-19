"use client";

import { AlertTriangle, RefreshCw, Settings2 } from "lucide-react";

interface ErrorStateProps {
  title?: string;
  message: string;
  code?: string;
  onRetry?: () => void;
  compact?: boolean;
}

export default function ErrorState({
  title,
  message,
  code,
  onRetry,
  compact = false,
}: ErrorStateProps) {
  const isConfigError = code === "CONFIGURATION_ERROR";
  const resolvedTitle =
    title ??
    (isConfigError
      ? "Database Configuration Required"
      : "Unable to load leads. Please try again.");

  if (compact) {
    return (
      <div
        role="alert"
        className="rounded-xl bg-df-red-light border-2 border-df-red p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="h-5 w-5 text-df-red shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-display text-sm font-bold text-df-dark">{resolvedTitle}</p>
            <p className="text-xs text-df-dark/80 mt-0.5">{message}</p>
          </div>
        </div>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border-2 border-df-dark font-display text-xs font-bold text-df-dark shadow-brutal-xs tactile-btn shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className="rounded-2xl bg-df-card border-2 border-df-red shadow-brutal p-8 sm:p-10 text-center"
    >
      <div className="mx-auto mb-4 h-12 w-12 rounded-xl bg-df-red-light border-2 border-df-red flex items-center justify-center">
        {isConfigError ? (
          <Settings2 className="h-6 w-6 text-df-red" aria-hidden="true" />
        ) : (
          <AlertTriangle className="h-6 w-6 text-df-red" aria-hidden="true" />
        )}
      </div>
      <h2 className="font-display text-xl font-bold text-df-dark mb-2">{resolvedTitle}</h2>
      <p className="text-sm text-df-gray max-w-lg mx-auto">{message}</p>
      {isConfigError ? (
        <p className="text-xs font-mono text-df-gray mt-3 bg-[#FAF9F5] inline-block px-3 py-1.5 rounded-lg border border-neutral-300">
          Configure MONGODB_URI in .env.local and restart the local server.
        </p>
      ) : null}
      {onRetry ? (
        <div className="mt-5">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-df-yellow border-2 border-df-dark font-display text-sm font-bold text-df-dark shadow-brutal-sm tactile-btn"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Try Again</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

"use client";

interface StatusBannerProps {
  loading: boolean;
  loadingMessage?: string;
  error: string | null;
  onDismissError: () => void;
}

export default function StatusBanner({ loading, loadingMessage, error, onDismissError }: StatusBannerProps) {
  if (!loading && !error) return null;

  return (
    <div className="flex flex-col gap-2 border-b border-neutral-200 bg-white px-4 py-2 text-sm">
      {loading && (
        <div className="flex items-center gap-2 text-neutral-700">
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-700" />
          <span>{loadingMessage || "Processando…"}</span>
        </div>
      )}
      {error && (
        <div className="flex items-start justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-800">
          <span className="whitespace-pre-wrap">{error}</span>
          <button
            type="button"
            onClick={onDismissError}
            className="shrink-0 text-red-700 underline hover:text-red-900"
          >
            fechar
          </button>
        </div>
      )}
    </div>
  );
}

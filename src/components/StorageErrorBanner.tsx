import { AlertTriangle, X } from 'lucide-react';

interface StorageErrorBannerProps {
  message: string;
  onDismiss: () => void;
}

export function StorageErrorBanner({
  message,
  onDismiss,
}: StorageErrorBannerProps) {
  return (
    <div
      role="alert"
      className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-rose-400 bg-rose-50 px-4 py-3 text-rose-950 dark:border-rose-700 dark:bg-rose-950/70 dark:text-rose-100"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle
          aria-hidden="true"
          className="mt-0.5 h-5 w-5 shrink-0 text-rose-700 dark:text-rose-300"
        />
        <p className="text-sm font-medium leading-snug">{message}</p>
      </div>
      <button
        type="button"
        aria-label="Dismiss error"
        onClick={onDismiss}
        className="inline-flex min-h-12 min-w-12 shrink-0 cursor-pointer items-center justify-center rounded-lg text-rose-800 transition hover:bg-rose-100 dark:text-rose-200 dark:hover:bg-rose-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
      >
        <X aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>
  );
}

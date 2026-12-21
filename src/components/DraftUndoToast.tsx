import { RotateCcw, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { Clock } from '../domain/clock';

export interface UndoToastItem {
  episodeId: string;
  label: string;
}

interface DraftUndoToastProps {
  toast: UndoToastItem | null;
  clock: Clock;
  durationMs: number;
  onUndo: (episodeId: string) => void;
  onDismiss: () => void;
}

type AriaNotifyDocument = Document & {
  ariaNotify?: (announcement: string) => void;
};

export function DraftUndoToast({
  toast,
  clock,
  durationMs,
  onUndo,
  onDismiss,
}: DraftUndoToastProps) {
  const toastRef = useRef<HTMLDivElement | null>(null);
  const cancelTimerRef = useRef<(() => void) | null>(null);
  const isFocusedRef = useRef(false);

  const visibleMessage = toast ? `Saved "${toast.label}" as Draft.` : '';

  const scheduleDismiss = () => {
    cancelTimerRef.current?.();
    cancelTimerRef.current = clock.schedule(() => {
      if (!isFocusedRef.current) {
        onDismiss();
      }
    }, durationMs);
  };

  useEffect(() => {
    isFocusedRef.current = false;

    if (!toast) {
      cancelTimerRef.current?.();
      cancelTimerRef.current = null;
      return;
    }

    const doc = document as AriaNotifyDocument;
    if (typeof doc.ariaNotify === 'function') {
      doc.ariaNotify(`${visibleMessage} Actions available`);
    }

    const el = toastRef.current;
    if (
      el &&
      'popover' in HTMLElement.prototype &&
      typeof el.showPopover === 'function'
    ) {
      try {
        el.showPopover();
      } catch {
        // Ignore if already open or unsupported in simulated DOM
      }
    }

    scheduleDismiss();

    return () => {
      cancelTimerRef.current?.();
      cancelTimerRef.current = null;
      isFocusedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast?.episodeId, clock, durationMs]);

  return (
    <>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {visibleMessage ? `${visibleMessage} Actions available` : ''}
      </div>

      <div
        role="region"
        aria-label="Notifications"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-30 flex justify-center px-4"
      >
        {toast && (
          <div
            ref={toastRef}
            popover="manual"
            onFocus={() => {
              isFocusedRef.current = true;
              cancelTimerRef.current?.();
            }}
            onBlur={(event) => {
              if (
                !event.currentTarget.contains(event.relatedTarget as Node | null)
              ) {
                isFocusedRef.current = false;
                scheduleDismiss();
              }
            }}
            className="toast-card pointer-events-auto fixed inset-x-4 top-auto bottom-20 mx-auto flex w-auto max-w-2xl items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-slate-50 shadow-lg dark:border-slate-500 dark:bg-slate-800"
          >
            <p className="text-sm font-medium leading-snug">{visibleMessage}</p>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => onUndo(toast.episodeId)}
                className="inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-teal-400 px-3.5 text-sm font-bold text-slate-950 transition hover:bg-teal-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <RotateCcw aria-hidden="true" className="h-4 w-4" />
                Undo
              </button>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={onDismiss}
                className="inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-lg text-slate-300 transition hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

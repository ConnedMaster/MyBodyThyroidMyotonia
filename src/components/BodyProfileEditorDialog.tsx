import { Trash2, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  BODY_PROFILE_FREQUENCY_LABELS,
  BODY_PROFILE_FREQUENCY_ORDER,
  createBodyProfileEntryInputFromEntry,
  createDefaultBodyProfileEntryInput,
  normalizeBodyProfileEntryInput,
  type BodyProfileEntryInput,
} from '../domain/bodyProfile';
import { mergeUniqueCaseInsensitive } from '../domain/episodes';
import type { BodyProfileEntry, VocabularySettings } from '../domain/types';
import { ConfirmDialog } from './ConfirmDialog';

interface BodyProfileEditorDialogProps {
  mode: 'create' | 'edit';
  entry?: BodyProfileEntry;
  vocabulary: VocabularySettings;
  saveError: string | null;
  onClearError: () => void;
  onSave: (input: BodyProfileEntryInput) => Promise<void>;
  onDelete?: (entryId: string) => Promise<void>;
  onClose: () => void;
}

export function BodyProfileEditorDialog({
  mode,
  entry,
  vocabulary,
  saveError,
  onClearError,
  onSave,
  onDelete,
  onClose,
}: BodyProfileEditorDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const regionSelectRef = useRef<HTMLSelectElement | null>(null);
  const contextTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const titleId = useId();
  const formId = useId();
  const alertId = useId();
  const regionSelectId = useId();
  const contextInputId = useId();
  const contextHelpId = useId();
  const onsetInputId = useId();
  const onsetHelpId = useId();

  const [initialInput] = useState<BodyProfileEntryInput>(() =>
    entry
      ? createBodyProfileEntryInputFromEntry(entry)
      : createDefaultBodyProfileEntryInput(),
  );
  const initialSnapshot = useMemo(
    () => JSON.stringify(normalizeBodyProfileEntryInput(initialInput)),
    [initialInput],
  );

  const [draft, setDraft] = useState<BodyProfileEntryInput>(initialInput);
  const [validationError, setValidationError] = useState<{
    field: 'region' | 'context';
    message: string;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const isDirty =
    JSON.stringify(normalizeBodyProfileEntryInput(draft)) !== initialSnapshot;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    dialog.setAttribute('closedby', 'closerequest');
    if (!dialog.open) {
      dialog.showModal();
    }
    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  const regionOptions = mergeUniqueCaseInsensitive(
    vocabulary.bodyRegions,
    [initialInput.region, draft.region].filter(Boolean),
  );

  const handleRequestClose = () => {
    if (isSubmitting) {
      return;
    }
    if (isDirty) {
      setShowDiscardConfirm(true);
    } else {
      onClose();
    }
  };

  const handleSave = async () => {
    if (isSubmitting) {
      return;
    }
    const normalized = normalizeBodyProfileEntryInput(draft);
    if (!normalized.region) {
      setValidationError({
        field: 'region',
        message: 'Please select a Body Region.',
      });
      regionSelectRef.current?.focus();
      return;
    }
    if (!normalized.context) {
      setValidationError({
        field: 'context',
        message: 'Please describe the typical manifestation or context.',
      });
      contextTextareaRef.current?.focus();
      return;
    }
    setValidationError(null);
    onClearError();
    setIsSubmitting(true);
    try {
      await onSave(normalized);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!entry || !onDelete || isSubmitting) {
      return;
    }
    setShowDeleteConfirm(false);
    setValidationError(null);
    onClearError();
    setIsSubmitting(true);
    try {
      await onDelete(entry.id);
    } finally {
      setIsSubmitting(false);
    }
  };

  const heading =
    mode === 'create' ? 'New Body Profile Entry' : 'Edit Body Profile Entry';
  const activeError = validationError?.message ?? saveError;

  return (
    <>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onCancel={(event) => {
          event.preventDefault();
          handleRequestClose();
        }}
        className="episode-editor-dialog fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-[var(--surface-page)] p-0 text-[var(--text-primary)]"
      >
        <div className="app-surface-card pt-safe sticky top-0 z-10 border-b px-4 py-2.5">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleRequestClose}
              className="inline-flex min-h-12 min-w-12 cursor-pointer items-center gap-1 rounded-xl px-3 text-sm font-semibold app-text-secondary transition hover:opacity-80 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
            >
              <X aria-hidden="true" className="h-4 w-4" />
              Cancel
            </button>
            <h1 id={titleId} className="text-base font-bold">
              {heading}
            </h1>
            <button
              type="submit"
              form={formId}
              disabled={isSubmitting}
              className="inline-flex min-h-12 min-w-12 cursor-pointer items-center rounded-xl bg-teal-700 px-4 text-sm font-bold text-white transition hover:bg-teal-800 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:bg-teal-400 dark:text-slate-950 dark:hover:bg-teal-300"
            >
              {isSubmitting ? 'Saving…' : 'Save'}
            </button>
          </div>
          {activeError && (
            <div
              id={alertId}
              role="alert"
              className="mx-auto mt-2 max-w-2xl rounded-xl border border-rose-500 bg-rose-50 p-3 text-sm font-medium text-rose-950 dark:border-rose-600 dark:bg-rose-950/60 dark:text-rose-100"
            >
              {activeError}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-4 pt-4 pb-[max(3rem,env(safe-area-inset-bottom))]">
          <form
            id={formId}
            onSubmit={(event) => {
              event.preventDefault();
              void handleSave();
            }}
            className="mx-auto max-w-2xl space-y-6"
          >
            <section className="app-surface-card space-y-4 rounded-2xl border p-4">
              <div className="space-y-1">
                <label
                  htmlFor={regionSelectId}
                  className="block text-sm font-semibold"
                >
                  Body Region
                </label>
                <select
                  ref={regionSelectRef}
                  id={regionSelectId}
                  name="region"
                  value={draft.region}
                  aria-invalid={validationError?.field === 'region'}
                  aria-describedby={
                    validationError?.field === 'region' ? alertId : undefined
                  }
                  onChange={(event) => {
                    const nextRegion = event.target.value;
                    setDraft((prev) => ({ ...prev, region: nextRegion }));
                    if (
                      validationError?.field === 'region' &&
                      nextRegion.trim().length > 0
                    ) {
                      setValidationError(null);
                    }
                    if (saveError) {
                      onClearError();
                    }
                  }}
                  className="app-surface-card min-h-12 w-full rounded-xl border px-3.5 text-base focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
                >
                  <option value="">Select a Body Region</option>
                  {regionOptions.map((region) => (
                    <option key={region} value={region}>
                      {region}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor={contextInputId}
                  className="block text-sm font-semibold"
                >
                  Manifestation / Context
                </label>
                <p id={contextHelpId} className="text-xs app-text-secondary">
                  Summarize how symptoms typically feel or present in this Body
                  Region.
                </p>
                <textarea
                  ref={contextTextareaRef}
                  id={contextInputId}
                  name="context"
                  rows={3}
                  value={draft.context}
                  aria-invalid={validationError?.field === 'context'}
                  aria-describedby={
                    validationError?.field === 'context'
                      ? `${contextHelpId} ${alertId}`
                      : contextHelpId
                  }
                  onChange={(event) => {
                    const nextContext = event.target.value;
                    setDraft((prev) => ({ ...prev, context: nextContext }));
                    if (
                      validationError?.field === 'context' &&
                      nextContext.trim().length > 0
                    ) {
                      setValidationError(null);
                    }
                    if (saveError) {
                      onClearError();
                    }
                  }}
                  placeholder="e.g., Typical stiffness, weakness, delayed relaxation, or recovery time…"
                  className="app-surface-card w-full rounded-xl border px-3.5 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor={onsetInputId}
                  className="block text-sm font-semibold"
                >
                  Onset &amp; Typical Trigger (optional)
                </label>
                <p id={onsetHelpId} className="text-xs app-text-secondary">
                  Note how it usually begins and any recurring Triggers.
                </p>
                <textarea
                  id={onsetInputId}
                  name="onsetAndTrigger"
                  rows={2}
                  value={draft.onsetAndTrigger}
                  aria-describedby={onsetHelpId}
                  onChange={(event) => {
                    setDraft((prev) => ({
                      ...prev,
                      onsetAndTrigger: event.target.value,
                    }));
                    if (saveError) {
                      onClearError();
                    }
                  }}
                  placeholder="e.g., Cold exposure, cold drinks, rest after exertion, or morning wake-up…"
                  className="app-surface-card w-full rounded-xl border px-3.5 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
                />
              </div>

              <fieldset className="space-y-2">
                <legend className="text-sm font-semibold">Frequency tier</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {BODY_PROFILE_FREQUENCY_ORDER.map((tier) => {
                    const selected = draft.frequency === tier;
                    return (
                      <button
                        key={tier}
                        type="button"
                        disabled={isSubmitting}
                        aria-pressed={selected}
                        onClick={() => {
                          setDraft((prev) => ({ ...prev, frequency: tier }));
                          if (saveError) {
                            onClearError();
                          }
                        }}
                        className={`min-h-12 cursor-pointer rounded-xl border px-3 py-2 text-sm font-semibold transition disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                          selected
                            ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
                            : 'app-surface-card hover:opacity-90'
                        }`}
                      >
                        {BODY_PROFILE_FREQUENCY_LABELS[tier]}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </section>

            {mode === 'edit' && entry && onDelete && (
              <div className="pt-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setShowDeleteConfirm(true)}
                  className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-500 px-4 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 dark:border-rose-600 dark:text-rose-300 dark:hover:bg-rose-950/50"
                >
                  <Trash2 aria-hidden="true" className="h-4 w-4" />
                  Delete Entry
                </button>
              </div>
            )}
          </form>
        </div>
      </dialog>

      <ConfirmDialog
        open={showDiscardConfirm}
        title="Discard unsaved Body Profile changes?"
        description="Your edits to this Body Profile entry have not been saved yet."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        onConfirm={() => {
          setShowDiscardConfirm(false);
          onClose();
        }}
        onCancel={() => setShowDiscardConfirm(false)}
      />

      <ConfirmDialog
        open={showDeleteConfirm}
        title="Delete this Body Profile entry?"
        description={
          entry
            ? `Delete the "${entry.region}" Body Profile entry from your local device storage?`
            : ''
        }
        confirmLabel="Delete Entry"
        cancelLabel="Cancel"
        onConfirm={() => {
          void handleConfirmDelete();
        }}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </>
  );
}

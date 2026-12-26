import { Trash2, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { formatTimeHHMM, type Clock } from '../domain/clock';
import {
  APPROXIMATE_TIME_LABELS,
  APPROXIMATE_TIME_ORDER,
  mergeUniqueCaseInsensitive,
} from '../domain/episodes';
import {
  createDefaultJournalEntryInput,
  createJournalEntryInputFromEntry,
  normalizeJournalEntryInput,
  type JournalEntryInput,
} from '../domain/journalEntries';
import type {
  DietaryFactorValence,
  JournalEntry,
  JournalTimeMode,
  VocabularySettings,
} from '../domain/types';
import { ConfirmDialog } from './ConfirmDialog';

const JOURNAL_TIME_MODES: Array<{ value: JournalTimeMode; label: string }> = [
  { value: 'exact', label: 'Exact' },
  { value: 'approximate', label: 'Approximate' },
];

interface JournalEntryEditorDialogProps {
  mode: 'create' | 'edit';
  entry?: JournalEntry;
  vocabulary: VocabularySettings;
  clock: Clock;
  saveError: string | null;
  onClearError: () => void;
  onSave: (input: JournalEntryInput) => Promise<void>;
  onDelete?: (entryId: string) => Promise<void>;
  onClose: () => void;
}

export function JournalEntryEditorDialog({
  mode,
  entry,
  vocabulary,
  clock,
  saveError,
  onClearError,
  onSave,
  onDelete,
  onClose,
}: JournalEntryEditorDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const formId = useId();
  const dateInputId = useId();
  const timeInputId = useId();
  const contentInputId = useId();
  const foodNotesInputId = useId();

  const [initialInput] = useState<JournalEntryInput>(() =>
    entry
      ? createJournalEntryInputFromEntry(entry)
      : createDefaultJournalEntryInput(clock.now()),
  );
  const initialSnapshot = useMemo(
    () => JSON.stringify(normalizeJournalEntryInput(initialInput)),
    [initialInput],
  );

  const [draft, setDraft] = useState<JournalEntryInput>(initialInput);
  const [validationError, setValidationError] = useState<{
    field: 'date' | 'content';
    message: string;
  } | null>(null);
  const alertId = useId();
  const contentHelpId = useId();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const isDirty =
    JSON.stringify(normalizeJournalEntryInput(draft)) !== initialSnapshot;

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
    const normalized = normalizeJournalEntryInput(draft);
    if (!normalized.date) {
      setValidationError({
        field: 'date',
        message: 'Please select a date for this Journal Entry.',
      });
      return;
    }
    if (!normalized.content) {
      setValidationError({
        field: 'content',
        message: 'Please write your reflection before saving.',
      });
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

  const setTimeMode = (nextMode: JournalTimeMode) => {
    setDraft((prev) => {
      if (nextMode === 'approximate') {
        return {
          ...prev,
          timeMode: nextMode,
          approximateTime: prev.approximateTime ?? 'morning',
        };
      }
      return {
        ...prev,
        timeMode: nextMode,
        startTime: prev.startTime ?? formatTimeHHMM(clock.now()),
      };
    });
  };

  const helpfulDietOptions = mergeUniqueCaseInsensitive(
    vocabulary.helpfulDietaryFactors,
    [
      ...initialInput.dietaryFactors,
      ...draft.dietaryFactors,
    ]
      .filter((item) => item.valence === 'helpful')
      .map((item) => item.label),
  );
  const cautionDietOptions = mergeUniqueCaseInsensitive(
    vocabulary.cautionDietaryFactors,
    [
      ...initialInput.dietaryFactors,
      ...draft.dietaryFactors,
    ]
      .filter((item) => item.valence === 'caution')
      .map((item) => item.label),
  );

  const hasDietaryFactor = (label: string, valence: DietaryFactorValence) =>
    draft.dietaryFactors.some(
      (item) =>
        item.valence === valence &&
        item.label.toLowerCase() === label.toLowerCase(),
    );

  const toggleDietaryFactor = (label: string, valence: DietaryFactorValence) => {
    setDraft((prev) => {
      const exists = prev.dietaryFactors.some(
        (item) =>
          item.valence === valence &&
          item.label.toLowerCase() === label.toLowerCase(),
      );
      return {
        ...prev,
        dietaryFactors: exists
          ? prev.dietaryFactors.filter(
              (item) =>
                !(
                  item.valence === valence &&
                  item.label.toLowerCase() === label.toLowerCase()
                ),
            )
          : [...prev.dietaryFactors, { label, valence }],
      };
    });
  };

  const chipClasses = (selected: boolean) =>
    `min-h-12 min-w-12 cursor-pointer rounded-xl border px-3.5 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
      selected
        ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
        : 'app-surface-card hover:opacity-90'
    }`;

  const helpfulChipClasses = (selected: boolean) =>
    `min-h-12 min-w-12 cursor-pointer rounded-xl border px-3.5 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
      selected
        ? 'border-emerald-700 bg-emerald-700 text-white dark:border-emerald-400 dark:bg-emerald-400 dark:text-slate-950'
        : 'app-surface-card hover:opacity-90'
    }`;

  const cautionChipClasses = (selected: boolean) =>
    `min-h-12 min-w-12 cursor-pointer rounded-xl border px-3.5 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
      selected
        ? 'border-orange-700 bg-orange-700 text-white dark:border-orange-400 dark:bg-orange-400 dark:text-slate-950'
        : 'app-surface-card hover:opacity-90'
    }`;

  const heading = mode === 'create' ? 'New Journal Entry' : 'Edit Journal Entry';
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
              <h2 className="text-sm font-bold tracking-wide uppercase app-text-secondary">
                Timing
              </h2>

              <div className="space-y-1">
                <label
                  htmlFor={dateInputId}
                  className="block text-sm font-semibold"
                >
                  Date
                </label>
                <input
                  id={dateInputId}
                  type="date"
                  value={draft.date}
                  aria-invalid={validationError?.field === 'date'}
                  aria-describedby={
                    validationError?.field === 'date' ? alertId : undefined
                  }
                  onChange={(event) => {
                    const nextDate = event.target.value;
                    setDraft((prev) => ({ ...prev, date: nextDate }));
                    if (
                      validationError?.field === 'date' &&
                      nextDate.trim().length > 0
                    ) {
                      setValidationError(null);
                    }
                    if (saveError) {
                      onClearError();
                    }
                  }}
                  className="app-surface-card min-h-12 w-full rounded-xl border px-3.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
                />
              </div>

              <fieldset className="space-y-2">
                <legend className="text-sm font-semibold">Time mode</legend>
                <div className="grid grid-cols-2 gap-2">
                  {JOURNAL_TIME_MODES.map((option) => {
                    const selected = draft.timeMode === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setTimeMode(option.value)}
                        className={chipClasses(selected)}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {draft.timeMode === 'exact' && (
                <div className="space-y-1">
                  <label
                    htmlFor={timeInputId}
                    className="block text-sm font-semibold"
                  >
                    Time
                  </label>
                  <input
                    id={timeInputId}
                    type="time"
                    value={draft.startTime ?? ''}
                    onChange={(event) =>
                      setDraft((prev) => ({
                        ...prev,
                        startTime: event.target.value,
                      }))
                    }
                    className="app-surface-card min-h-12 w-full rounded-xl border px-3.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
                  />
                </div>
              )}

              {draft.timeMode === 'approximate' && (
                <fieldset className="space-y-2">
                  <legend className="text-sm font-semibold">
                    Approximate time of day
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {APPROXIMATE_TIME_ORDER.map((timeKey) => {
                      const selected = draft.approximateTime === timeKey;
                      return (
                        <button
                          key={timeKey}
                          type="button"
                          aria-pressed={selected}
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              approximateTime: timeKey,
                            }))
                          }
                          className={chipClasses(selected)}
                        >
                          {APPROXIMATE_TIME_LABELS[timeKey]}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              )}
            </section>

            <section className="app-surface-card space-y-2 rounded-2xl border p-4">
              <label
                htmlFor={contentInputId}
                className="block text-sm font-bold tracking-wide uppercase app-text-secondary"
              >
                Journal Reflection
              </label>
              <p id={contentHelpId} className="text-xs app-text-secondary">
                Standalone Journal Entries never count as symptom Episodes and
                are hidden from Clinical Reports by default.
              </p>
              <textarea
                id={contentInputId}
                rows={5}
                value={draft.content}
                aria-invalid={validationError?.field === 'content'}
                aria-describedby={
                  validationError?.field === 'content'
                    ? `${contentHelpId} ${alertId}`
                    : contentHelpId
                }
                onChange={(event) => {
                  const nextContent = event.target.value;
                  setDraft((prev) => ({ ...prev, content: nextContent }));
                  if (
                    validationError?.field === 'content' &&
                    nextContent.trim().length > 0
                  ) {
                    setValidationError(null);
                  }
                  if (saveError) {
                    onClearError();
                  }
                }}
                placeholder="Quiet-day check-in, lab reflections, or dietary observations…"
                className="app-surface-card w-full rounded-xl border px-3.5 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
              />
            </section>

            <section className="app-surface-card space-y-4 rounded-2xl border p-4">
              <h2 className="text-sm font-bold tracking-wide uppercase app-text-secondary">
                Dietary Factors (optional)
              </h2>

              <fieldset className="space-y-2">
                <legend className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  Helpful Dietary Factors
                </legend>
                <div className="flex flex-wrap gap-2">
                  {helpfulDietOptions.map((factor) => {
                    const selected = hasDietaryFactor(factor, 'helpful');
                    return (
                      <button
                        key={factor}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleDietaryFactor(factor, 'helpful')}
                        className={helpfulChipClasses(selected)}
                      >
                        {factor}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset className="space-y-2">
                <legend className="text-xs font-semibold text-orange-800 dark:text-orange-300">
                  Caution Dietary Factors
                </legend>
                <div className="flex flex-wrap gap-2">
                  {cautionDietOptions.map((factor) => {
                    const selected = hasDietaryFactor(factor, 'caution');
                    return (
                      <button
                        key={factor}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleDietaryFactor(factor, 'caution')}
                        className={cautionChipClasses(selected)}
                      >
                        {factor}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="space-y-1">
                <label
                  htmlFor={foodNotesInputId}
                  className="block text-xs font-medium app-text-secondary"
                >
                  Dietary notes (optional)
                </label>
                <textarea
                  id={foodNotesInputId}
                  rows={2}
                  value={draft.foodNotes ?? ''}
                  onChange={(event) =>
                    setDraft((prev) => ({
                      ...prev,
                      foodNotes: event.target.value,
                    }))
                  }
                  placeholder="Food, drinks, or hydration observations"
                  className="app-surface-card w-full rounded-xl border px-3.5 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
                />
              </div>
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
                  Delete Journal Entry
                </button>
              </div>
            )}
          </form>
        </div>
      </dialog>

      <ConfirmDialog
        open={showDiscardConfirm}
        title="Discard unsaved Journal Entry changes?"
        description="Your edits to this Journal Entry have not been saved yet."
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
        title="Delete this Journal Entry permanently?"
        description="This will remove the Journal Entry from your local device storage."
        confirmLabel="Delete Journal Entry"
        cancelLabel="Cancel"
        onConfirm={() => {
          void handleConfirmDelete();
        }}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </>
  );
}

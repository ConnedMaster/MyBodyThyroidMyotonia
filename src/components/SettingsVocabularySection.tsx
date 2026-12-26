import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import {
  addVocabularyItem,
  removeVocabularyItem,
  VOCABULARY_CATEGORIES,
  type VocabularyCategory,
} from '../domain/presets';
import type { VocabularySettings } from '../domain/types';

interface SettingsVocabularySectionProps {
  vocabulary: VocabularySettings | null;
  onUpdateVocabulary: (next: VocabularySettings) => Promise<boolean>;
}

export function SettingsVocabularySection({
  vocabulary,
  onUpdateVocabulary,
}: SettingsVocabularySectionProps) {
  const [draftValues, setDraftValues] = useState<
    Partial<Record<VocabularyCategory, string>>
  >({});
  const [categoryErrors, setCategoryErrors] = useState<
    Partial<Record<VocabularyCategory, string>>
  >({});
  const [isUpdating, setIsUpdating] = useState(false);

  const handleAdd = async (category: VocabularyCategory) => {
    if (!vocabulary || isUpdating) {
      return;
    }
    const rawValue = draftValues[category] ?? '';
    const result = addVocabularyItem(vocabulary, category, rawValue);
    if (!result.added) {
      setCategoryErrors((prev) => ({ ...prev, [category]: result.error }));
      return;
    }
    setCategoryErrors((prev) => ({ ...prev, [category]: undefined }));
    setIsUpdating(true);
    try {
      const saved = await onUpdateVocabulary(result.next);
      if (saved) {
        setDraftValues((prev) =>
          prev[category] === rawValue ? { ...prev, [category]: '' } : prev,
        );
      }
    } finally {
      setIsUpdating(false);
    }
  };

  const handleRemove = async (category: VocabularyCategory, item: string) => {
    if (!vocabulary || isUpdating) {
      return;
    }
    const next = removeVocabularyItem(vocabulary, category, item);
    setIsUpdating(true);
    try {
      await onUpdateVocabulary(next);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <article className="app-surface-card space-y-4 rounded-xl border p-4 shadow-xs">
      <div>
        <h3 className="text-sm font-semibold">Custom Vocabularies</h3>
        <p className="text-xs app-text-secondary">
          Add or remove options used across Episode, Journal Entry, and Preset
          editors. Removing an item never alters previously recorded Episodes or
          Journal Entries.
        </p>
      </div>

      {!vocabulary ? (
        <p className="text-sm app-text-secondary">Loading vocabularies…</p>
      ) : (
        <div className="space-y-5">
          {VOCABULARY_CATEGORIES.map((category) => {
            const items = vocabulary[category.key];
            const error = categoryErrors[category.key];
            const inputValue = draftValues[category.key] ?? '';

            return (
              <section
                key={category.key}
                aria-labelledby={`vocab-${category.key}`}
                className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4 first:border-t-0 first:pt-0"
              >
                <h4
                  id={`vocab-${category.key}`}
                  className="text-xs font-bold tracking-wide uppercase app-text-secondary"
                >
                  {category.label}
                </h4>

                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleAdd(category.key);
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    aria-label={`Add ${category.label} option`}
                    value={inputValue}
                    onChange={(event) => {
                      setDraftValues((prev) => ({
                        ...prev,
                        [category.key]: event.target.value,
                      }));
                      if (error) {
                        setCategoryErrors((prev) => ({
                          ...prev,
                          [category.key]: undefined,
                        }));
                      }
                    }}
                    placeholder={category.placeholder}
                    className="app-surface-card min-h-12 min-w-0 flex-1 rounded-xl border px-3.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
                  />
                  <button
                    type="submit"
                    disabled={isUpdating}
                    className="app-surface-card inline-flex min-h-12 cursor-pointer items-center gap-1 rounded-xl border px-4 text-sm font-semibold transition hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                  >
                    <Plus aria-hidden="true" className="h-4 w-4" />
                    Add
                  </button>
                </form>

                {error && (
                  <p
                    role="alert"
                    className="text-xs font-medium text-rose-700 dark:text-rose-300"
                  >
                    {error}
                  </p>
                )}

                {items.length === 0 ? (
                  <p className="text-xs app-text-secondary">
                    No options in this list.
                  </p>
                ) : (
                  <ul className="flex flex-wrap gap-2">
                    {items.map((item) => (
                      <li
                        key={item}
                        className="inline-flex min-h-12 items-center gap-1 rounded-xl border border-[var(--border-subtle)] pl-3 pr-1 text-sm"
                      >
                        <span>{item}</span>
                        <button
                          type="button"
                          disabled={isUpdating}
                          aria-label={`Remove ${item} from ${category.label}`}
                          onClick={() => {
                            void handleRemove(category.key, item);
                          }}
                          className="inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-lg app-text-secondary transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                        >
                          <X aria-hidden="true" className="h-4 w-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </article>
  );
}

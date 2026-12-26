import { Clock3, FileText, Home, Settings } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DraftUndoToast,
  type UndoToastItem,
} from './components/DraftUndoToast';
import { EpisodeEditorDialog } from './components/EpisodeEditorDialog';
import { JournalEntryEditorDialog } from './components/JournalEntryEditorDialog';
import { PresetEditorDialog } from './components/PresetEditorDialog';
import { StorageErrorBanner } from './components/StorageErrorBanner';
import { formatDateKey, systemClock, type Clock } from './domain/clock';
import {
  compareRecordsReverseChronological,
  isActiveOngoingEpisode,
  type EpisodeDetailsInput,
} from './domain/episodes';
import type { JournalEntryInput } from './domain/journalEntries';
import type { PresetInput } from './domain/presets';
import type {
  Episode,
  JournalEntry,
  Preset,
  VocabularySettings,
} from './domain/types';
import {
  requestPersistentStorage,
  type PersistenceRequester,
  type PersistenceStatus,
} from './platform/storagePersistence';
import {
  createLocalStore,
  getDefaultLocalStore,
  type LocalStore,
  type OngoingEpisodeAction,
} from './store/localStore';
import { HomeView } from './views/HomeView';
import { SettingsView } from './views/SettingsView';
import { TimelineView } from './views/TimelineView';

type TabId = 'home' | 'timeline' | 'report' | 'settings';

const UNDO_WINDOW_MS = 5000;

const NAV_TABS: Array<{ id: TabId; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'timeline', label: 'Timeline', icon: Clock3 },
  { id: 'report', label: 'Clinical Report', icon: FileText },
  { id: 'settings', label: 'Settings & Data', icon: Settings },
];

function describeError(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'Unexpected local storage error.';
}

type EditorState =
  | { mode: 'create' }
  | { mode: 'edit'; episode: Episode }
  | null;

type JournalEditorState =
  | { mode: 'create' }
  | { mode: 'edit'; entry: JournalEntry }
  | null;

type PresetEditorState =
  | { mode: 'create' }
  | { mode: 'edit'; preset: Preset }
  | null;

export interface AppProps {
  store?: LocalStore;
  clock?: Clock;
  requestPersistence?: PersistenceRequester;
}

export function App({
  store: providedStore,
  clock = systemClock,
  requestPersistence = requestPersistentStorage,
}: AppProps) {
  const [store] = useState<LocalStore>(() => {
    if (providedStore) {
      return providedStore;
    }
    return clock === systemClock
      ? getDefaultLocalStore()
      : createLocalStore({ clock });
  });
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [presets, setPresets] = useState<Preset[]>([]);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [vocabulary, setVocabulary] = useState<VocabularySettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [persistenceStatus, setPersistenceStatus] =
    useState<PersistenceStatus>('pending');
  const [storageError, setStorageError] = useState<string | null>(null);
  const [undoToast, setUndoToast] = useState<UndoToastItem | null>(null);
  const [editorState, setEditorState] = useState<EditorState>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [journalEditorState, setJournalEditorState] =
    useState<JournalEditorState>(null);
  const [journalEditorError, setJournalEditorError] = useState<string | null>(
    null,
  );
  const [presetEditorState, setPresetEditorState] =
    useState<PresetEditorState>(null);
  const [presetEditorError, setPresetEditorError] = useState<string | null>(
    null,
  );
  const [busyOngoingId, setBusyOngoingId] = useState<string | null>(null);

  const ongoingEpisodes = useMemo(
    () => episodes.filter(isActiveOngoingEpisode),
    [episodes],
  );
  const todayDateKey = formatDateKey(clock.now());

  useEffect(() => {
    let cancelled = false;

    void requestPersistence()
      .then((status) => {
        if (!cancelled) {
          setPersistenceStatus(status);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPersistenceStatus('unsupported');
        }
      });

    async function load() {
      try {
        await store.initialize();
        const [
          loadedPresets,
          loadedEpisodes,
          loadedJournalEntries,
          loadedVocabulary,
        ] = await Promise.all([
          store.listPresets(),
          store.listEpisodes(),
          store.listJournalEntries(),
          store.getVocabulary(),
        ]);
        if (!cancelled) {
          setPresets(loadedPresets);
          setEpisodes(loadedEpisodes);
          setJournalEntries(loadedJournalEntries);
          setVocabulary(loadedVocabulary);
        }
      } catch (error) {
        if (!cancelled) {
          setStorageError(
            `Could not load local records: ${describeError(error)}`,
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [store, requestPersistence]);

  const handleCapturePreset = useCallback(
    async (presetId: string) => {
      try {
        setStorageError(null);
        const draft = await store.createDraftFromPreset(presetId);
        const updatedEpisodes = await store.listEpisodes();
        setEpisodes(updatedEpisodes);
        setUndoToast({
          episodeId: draft.id,
          label: draft.presetLabel ?? 'Episode',
        });
      } catch (error) {
        setUndoToast(null);
        setStorageError(
          `Could not save Draft Episode to local storage: ${describeError(error)}`,
        );
      }
    },
    [store],
  );

  const handleUndoDraft = useCallback(
    async (episodeId: string) => {
      try {
        setStorageError(null);
        await store.deleteEpisode(episodeId);
        const updatedEpisodes = await store.listEpisodes();
        setEpisodes(updatedEpisodes);
        setUndoToast(null);
      } catch (error) {
        setStorageError(
          `Could not undo Draft Episode in local storage: ${describeError(error)}`,
        );
      }
    },
    [store],
  );

  const handleDismissToast = useCallback(() => {
    setUndoToast(null);
  }, []);

  const handleOpenCreateEditor = useCallback(() => {
    setEditorError(null);
    setEditorState({ mode: 'create' });
  }, []);

  const handleOpenEditEditor = useCallback((episode: Episode) => {
    setEditorError(null);
    setEditorState({ mode: 'edit', episode });
  }, []);

  const handleCloseEditor = useCallback(() => {
    setEditorError(null);
    setEditorState(null);
  }, []);

  const handleSaveEpisode = useCallback(
    async (input: EpisodeDetailsInput) => {
      if (!editorState) {
        return;
      }
      try {
        setEditorError(null);
        if (editorState.mode === 'create') {
          await store.createEpisode(input);
        } else {
          await store.updateEpisode(editorState.episode.id, input);
          setUndoToast((current) =>
            current?.episodeId === editorState.episode.id ? null : current,
          );
        }
        const updatedEpisodes = await store.listEpisodes();
        setEpisodes(updatedEpisodes);
        setEditorState(null);
      } catch (error) {
        setEditorError(
          `Could not save Episode to local storage: ${describeError(error)}`,
        );
      }
    },
    [editorState, store],
  );

  const handleMarkReviewed = useCallback(
    async (episodeId: string) => {
      try {
        setStorageError(null);
        await store.markEpisodeReviewed(episodeId);
        const updatedEpisodes = await store.listEpisodes();
        setEpisodes(updatedEpisodes);
        setUndoToast((current) =>
          current?.episodeId === episodeId ? null : current,
        );
      } catch (error) {
        setStorageError(
          `Could not mark Draft Episode reviewed: ${describeError(error)}`,
        );
      }
    },
    [store],
  );

  const handleOngoingAction = useCallback(
    async (episodeId: string, action: OngoingEpisodeAction) => {
      if (busyOngoingId) {
        return;
      }
      setBusyOngoingId(episodeId);
      try {
        setStorageError(null);
        await store.applyOngoingEpisodeAction(episodeId, action);
        const updatedEpisodes = await store.listEpisodes();
        setEpisodes(updatedEpisodes);
        if (action === 'ended' || action === 'recovered') {
          setUndoToast((current) =>
            current?.episodeId === episodeId ? null : current,
          );
        }
      } catch (error) {
        setStorageError(
          `Could not update Ongoing Episode: ${describeError(error)}`,
        );
      } finally {
        setBusyOngoingId(null);
      }
    },
    [busyOngoingId, store],
  );

  const handleDeleteEpisode = useCallback(
    async (episodeId: string) => {
      try {
        setEditorError(null);
        await store.deleteEpisode(episodeId);
        const updatedEpisodes = await store.listEpisodes();
        setEpisodes(updatedEpisodes);
        setUndoToast((current) =>
          current?.episodeId === episodeId ? null : current,
        );
        setEditorState(null);
      } catch (error) {
        setEditorError(
          `Could not delete Episode from local storage: ${describeError(error)}`,
        );
      }
    },
    [store],
  );

  const handleOpenCreateJournalEntry = useCallback(() => {
    setJournalEditorError(null);
    setJournalEditorState({ mode: 'create' });
  }, []);

  const handleOpenEditJournalEntry = useCallback((entry: JournalEntry) => {
    setJournalEditorError(null);
    setJournalEditorState({ mode: 'edit', entry });
  }, []);

  const handleCloseJournalEditor = useCallback(() => {
    setJournalEditorError(null);
    setJournalEditorState(null);
  }, []);

  const handleSaveJournalEntry = useCallback(
    async (input: JournalEntryInput) => {
      if (!journalEditorState) {
        return;
      }
      try {
        setJournalEditorError(null);
        let saved: JournalEntry;
        if (journalEditorState.mode === 'create') {
          saved = await store.createJournalEntry(input);
          setJournalEntries((prev) =>
            [...prev, saved].sort(compareRecordsReverseChronological),
          );
        } else {
          saved = await store.updateJournalEntry(
            journalEditorState.entry.id,
            input,
          );
          setJournalEntries((prev) =>
            prev
              .map((item) => (item.id === saved.id ? saved : item))
              .sort(compareRecordsReverseChronological),
          );
        }
        setJournalEditorState(null);
      } catch (error) {
        setJournalEditorError(
          `Could not save Journal Entry to local storage: ${describeError(error)}`,
        );
      }
    },
    [journalEditorState, store],
  );

  const handleDeleteJournalEntry = useCallback(
    async (entryId: string) => {
      try {
        setJournalEditorError(null);
        await store.deleteJournalEntry(entryId);
        setJournalEntries((prev) => prev.filter((item) => item.id !== entryId));
        setJournalEditorState(null);
      } catch (error) {
        setJournalEditorError(
          `Could not delete Journal Entry from local storage: ${describeError(error)}`,
        );
      }
    },
    [store],
  );

  const handleOpenCreatePreset = useCallback(() => {
    setPresetEditorError(null);
    setPresetEditorState({ mode: 'create' });
  }, []);

  const handleOpenEditPreset = useCallback((preset: Preset) => {
    setPresetEditorError(null);
    setPresetEditorState({ mode: 'edit', preset });
  }, []);

  const handleClosePresetEditor = useCallback(() => {
    setPresetEditorError(null);
    setPresetEditorState(null);
  }, []);

  const handleSavePreset = useCallback(
    async (input: PresetInput) => {
      if (!presetEditorState) {
        return;
      }
      try {
        setPresetEditorError(null);
        let saved: Preset;
        if (presetEditorState.mode === 'create') {
          saved = await store.createPreset(input);
          setPresets((prev) =>
            [...prev, saved].sort((a, b) => a.order - b.order),
          );
        } else {
          saved = await store.updatePreset(presetEditorState.preset.id, input);
          setPresets((prev) =>
            prev
              .map((item) => (item.id === saved.id ? saved : item))
              .sort((a, b) => a.order - b.order),
          );
        }
        setPresetEditorState(null);
      } catch (error) {
        setPresetEditorError(
          `Could not save Preset to local storage: ${describeError(error)}`,
        );
      }
    },
    [presetEditorState, store],
  );

  const handleDeletePreset = useCallback(
    async (presetId: string) => {
      try {
        setPresetEditorError(null);
        setStorageError(null);
        await store.deletePreset(presetId);
        const updatedPresets = await store.listPresets();
        setPresets(updatedPresets);
        setPresetEditorState((current) =>
          current?.mode === 'edit' && current.preset.id === presetId
            ? null
            : current,
        );
      } catch (error) {
        const message = `Could not delete Preset from local storage: ${describeError(error)}`;
        if (presetEditorState) {
          setPresetEditorError(message);
        } else {
          setStorageError(message);
        }
      }
    },
    [presetEditorState, store],
  );

  const handleReorderPresets = useCallback(
    async (orderedIds: string[]) => {
      try {
        setStorageError(null);
        const updatedPresets = await store.reorderPresets(orderedIds);
        setPresets(updatedPresets);
      } catch (error) {
        setStorageError(
          `Could not reorder Presets in local storage: ${describeError(error)}`,
        );
      }
    },
    [store],
  );

  const handleUpdateVocabulary = useCallback(
    async (next: VocabularySettings): Promise<boolean> => {
      try {
        setStorageError(null);
        const saved = await store.updateVocabulary(next);
        setVocabulary(saved);
        return true;
      } catch (error) {
        setStorageError(
          `Could not save vocabulary settings: ${describeError(error)}`,
        );
        return false;
      }
    },
    [store],
  );

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="sticky top-0 z-10 border-b app-surface-card px-4 py-3">
        <div className="mx-auto max-w-2xl">
          <h1 className="text-lg font-bold tracking-tight">
            MyBodyThyroidMyotonia
          </h1>
          <p className="text-xs app-text-secondary">
            Local-only thyroid &amp; myotonia tracker
          </p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-4 pb-28">
        {storageError && (
          <StorageErrorBanner
            message={storageError}
            onDismiss={() => setStorageError(null)}
          />
        )}

        {activeTab === 'home' && (
          <HomeView
            presets={presets}
            ongoingEpisodes={ongoingEpisodes}
            todayDateKey={todayDateKey}
            busyOngoingId={busyOngoingId}
            isLoading={isLoading}
            canCreateDetailed={Boolean(vocabulary)}
            onCapturePreset={(presetId) => {
              void handleCapturePreset(presetId);
            }}
            onCreateDetailedEpisode={handleOpenCreateEditor}
            onCreateJournalEntry={handleOpenCreateJournalEntry}
            onOngoingAction={(episodeId, action) => {
              void handleOngoingAction(episodeId, action);
            }}
            onEditEpisode={handleOpenEditEditor}
          />
        )}

        {activeTab === 'timeline' && (
          <TimelineView
            episodes={episodes}
            journalEntries={journalEntries}
            todayDateKey={todayDateKey}
            isLoading={isLoading}
            canCreateJournal={Boolean(vocabulary)}
            onEditEpisode={handleOpenEditEditor}
            onMarkReviewed={(episodeId) => {
              void handleMarkReviewed(episodeId);
            }}
            onCreateJournalEntry={handleOpenCreateJournalEntry}
            onEditJournalEntry={handleOpenEditJournalEntry}
          />
        )}

        {activeTab === 'report' && (
          <section aria-labelledby="report-heading" className="space-y-2">
            <h2 id="report-heading" className="text-base font-semibold">
              Clinical Report
            </h2>
            <p className="text-sm app-text-secondary">
              Date-bounded Clinical Reports for medical appointments will appear
              here once configured.
            </p>
          </section>
        )}

        {activeTab === 'settings' && (
          <SettingsView
            persistenceStatus={persistenceStatus}
            presets={presets}
            vocabulary={vocabulary}
            onCreatePreset={handleOpenCreatePreset}
            onEditPreset={handleOpenEditPreset}
            onReorderPresets={handleReorderPresets}
            onDeletePreset={(presetId) => {
              void handleDeletePreset(presetId);
            }}
            onUpdateVocabulary={handleUpdateVocabulary}
          />
        )}
      </main>

      {presetEditorState && vocabulary && (
        <PresetEditorDialog
          key={
            presetEditorState.mode === 'create'
              ? 'create-preset'
              : `edit-preset-${presetEditorState.preset.id}`
          }
          mode={presetEditorState.mode}
          preset={
            presetEditorState.mode === 'edit'
              ? presetEditorState.preset
              : undefined
          }
          vocabulary={vocabulary}
          saveError={presetEditorError}
          onClearError={() => setPresetEditorError(null)}
          onSave={handleSavePreset}
          onDelete={
            presetEditorState.mode === 'edit' ? handleDeletePreset : undefined
          }
          onClose={handleClosePresetEditor}
        />
      )}

      {journalEditorState && vocabulary && (
        <JournalEntryEditorDialog
          key={
            journalEditorState.mode === 'create'
              ? 'create-journal-entry'
              : `edit-journal-${journalEditorState.entry.id}`
          }
          mode={journalEditorState.mode}
          entry={
            journalEditorState.mode === 'edit'
              ? journalEditorState.entry
              : undefined
          }
          vocabulary={vocabulary}
          clock={clock}
          saveError={journalEditorError}
          onClearError={() => setJournalEditorError(null)}
          onSave={handleSaveJournalEntry}
          onDelete={
            journalEditorState.mode === 'edit'
              ? handleDeleteJournalEntry
              : undefined
          }
          onClose={handleCloseJournalEditor}
        />
      )}

      {editorState && vocabulary && (
        <EpisodeEditorDialog
          key={
            editorState.mode === 'create'
              ? 'create-episode'
              : `edit-${editorState.episode.id}`
          }
          mode={editorState.mode}
          episode={editorState.mode === 'edit' ? editorState.episode : undefined}
          vocabulary={vocabulary}
          clock={clock}
          saveError={editorError}
          onClearError={() => setEditorError(null)}
          onSave={handleSaveEpisode}
          onDelete={
            editorState.mode === 'edit' ? handleDeleteEpisode : undefined
          }
          onClose={handleCloseEditor}
        />
      )}

      <DraftUndoToast
        toast={undoToast}
        clock={clock}
        durationMs={UNDO_WINDOW_MS}
        onUndo={(episodeId) => {
          void handleUndoDraft(episodeId);
        }}
        onDismiss={handleDismissToast}
      />

      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-20 border-t app-surface-card pb-safe"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-4">
          {NAV_TABS.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setActiveTab(id)}
                className={`relative flex min-h-14 cursor-pointer flex-col items-center justify-center gap-1 px-1 py-2 text-xs transition focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-600 ${
                  isActive
                    ? 'font-bold text-teal-700 dark:text-teal-300'
                    : 'font-medium app-text-secondary'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-3 top-0 h-1 rounded-b-full bg-teal-700 dark:bg-teal-300"
                  />
                )}
                <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

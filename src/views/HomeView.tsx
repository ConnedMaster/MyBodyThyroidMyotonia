import { BookOpen, Plus } from 'lucide-react';
import { OngoingFlaresBanner } from '../components/OngoingFlaresBanner';
import { SEVERITY_DISPLAY, SeverityBadge } from '../components/SeverityBadge';
import { formatBodyRegions, type Episode, type Preset } from '../domain/types';
import type { OngoingEpisodeAction } from '../store/localStore';

interface HomeViewProps {
  presets: Preset[];
  ongoingEpisodes: Episode[];
  todayDateKey: string;
  busyOngoingId: string | null;
  isLoading: boolean;
  canCreateDetailed: boolean;
  onCapturePreset: (presetId: string) => void;
  onCreateDetailedEpisode: () => void;
  onCreateJournalEntry: () => void;
  onOngoingAction: (episodeId: string, action: OngoingEpisodeAction) => void;
  onEditEpisode: (episode: Episode) => void;
}

export function HomeView({
  presets,
  ongoingEpisodes,
  todayDateKey,
  busyOngoingId,
  isLoading,
  canCreateDetailed,
  onCapturePreset,
  onCreateDetailedEpisode,
  onCreateJournalEntry,
  onOngoingAction,
  onEditEpisode,
}: HomeViewProps) {
  return (
    <div className="space-y-6">
      <OngoingFlaresBanner
        ongoingEpisodes={ongoingEpisodes}
        todayDateKey={todayDateKey}
        busyEpisodeId={busyOngoingId}
        onAction={onOngoingAction}
        onEditEpisode={onEditEpisode}
      />

      <section aria-labelledby="home-heading" className="space-y-4">
        <div>
          <h2 id="home-heading" className="text-base font-semibold">
            Quick-Capture Presets
          </h2>
          <p className="text-sm app-text-secondary">
            Tap once to save a timestamped Draft Episode immediately.
          </p>
        </div>

        {isLoading ? (
          <p className="text-sm app-text-secondary">Loading presets…</p>
        ) : (
          <>
            {presets.length === 0 ? (
              <div className="app-surface-card rounded-xl border p-4 text-sm app-text-secondary">
                No Presets configured. Create Presets in Settings &amp; Data or
                tap Detailed Episode below.
              </div>
            ) : (
              <div
                role="group"
                aria-label="Quick-Capture Presets"
                className="grid grid-cols-1 gap-3 sm:grid-cols-2"
              >
                {presets.map((preset) => {
                  const accent =
                    SEVERITY_DISPLAY[preset.defaultSeverity].accentClasses;
                  const regionText =
                    formatBodyRegions(preset.defaultBodyRegions) ||
                    'Recovery / check-in';
                  const subtitle =
                    preset.defaultDurationMode === 'ongoing'
                      ? `${regionText} · Ongoing`
                      : regionText;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onCapturePreset(preset.id)}
                      className={`app-surface-card min-h-20 w-full cursor-pointer rounded-xl border border-l-4 ${accent} p-4 text-left shadow-xs transition active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-base font-semibold leading-snug">
                          {preset.label}
                        </span>
                        <SeverityBadge severity={preset.defaultSeverity} />
                      </div>
                      <span className="mt-1.5 block text-xs app-text-secondary">
                        {subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={!canCreateDetailed}
                onClick={onCreateDetailedEpisode}
                className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-teal-700 bg-teal-50 px-4 text-sm font-semibold text-teal-900 transition hover:bg-teal-100 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 dark:border-teal-400 dark:bg-teal-950/50 dark:text-teal-200 dark:hover:bg-teal-950/80"
              >
                <Plus aria-hidden="true" className="h-4 w-4" />
                Detailed Episode
              </button>
              <button
                type="button"
                disabled={!canCreateDetailed}
                onClick={onCreateJournalEntry}
                className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-sky-700 bg-sky-50 px-4 text-sm font-semibold text-sky-900 transition hover:bg-sky-100 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-sky-400 dark:bg-sky-950/50 dark:text-sky-200 dark:hover:bg-sky-950/80"
              >
                <BookOpen aria-hidden="true" className="h-4 w-4" />
                Journal Entry
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

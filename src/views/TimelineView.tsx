import { SeverityBadge } from '../components/SeverityBadge';
import { SEVERITY_DISPLAY, type Episode } from '../domain/types';

interface TimelineViewProps {
  episodes: Episode[];
  isLoading: boolean;
}

export function TimelineView({ episodes, isLoading }: TimelineViewProps) {
  return (
    <section aria-labelledby="timeline-heading" className="space-y-4">
      <div>
        <h2 id="timeline-heading" className="text-base font-semibold">
          Timeline
        </h2>
        <p className="text-sm app-text-secondary">
          Chronological record of captured Episodes.
        </p>
      </div>

      {isLoading ? (
        <p className="text-sm app-text-secondary">Loading timeline…</p>
      ) : episodes.length === 0 ? (
        <div className="app-surface-card rounded-xl border p-5 text-sm app-text-secondary">
          No Episodes recorded yet. Tap a Preset on Home to capture your first
          Draft Episode.
        </div>
      ) : (
        <ul className="space-y-3">
          {episodes.map((episode) => {
            const accent = SEVERITY_DISPLAY[episode.severity].accentClasses;
            const regions = episode.bodyRegions
              .map((item) => item.region)
              .join(', ');
            const heading =
              episode.presetLabel ??
              (regions.length > 0 ? regions : 'Episode');

            return (
              <li
                key={episode.id}
                className={`app-surface-card rounded-xl border border-l-4 ${accent} p-4 shadow-xs`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <h3 className="text-base font-semibold leading-snug">
                      {heading}
                    </h3>
                    <p className="text-xs app-text-secondary">
                      <span>{episode.date}</span>
                      {episode.startTime ? (
                        <span> · {episode.startTime}</span>
                      ) : null}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {episode.isDraft && (
                      <span className="inline-flex items-center rounded-full border border-indigo-400 bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-950 dark:border-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-200">
                        Needs details
                      </span>
                    )}
                    <SeverityBadge severity={episode.severity} />
                  </div>
                </div>

                {regions.length > 0 && (
                  <p className="mt-2 text-sm app-text-secondary">
                    <span className="font-medium">Body Regions:</span> {regions}
                  </p>
                )}

                {episode.triggers.length > 0 && (
                  <p className="mt-1 text-sm app-text-secondary">
                    <span className="font-medium">Triggers:</span>{' '}
                    {episode.triggers.join(', ')}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

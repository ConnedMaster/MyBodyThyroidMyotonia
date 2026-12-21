import { SeverityBadge } from '../components/SeverityBadge';
import { SEVERITY_DISPLAY, type Preset } from '../domain/types';

interface HomeViewProps {
  presets: Preset[];
  isLoading: boolean;
  onCapturePreset: (presetId: string) => void;
}

export function HomeView({
  presets,
  isLoading,
  onCapturePreset,
}: HomeViewProps) {
  return (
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {presets.map((preset) => {
            const accent = SEVERITY_DISPLAY[preset.defaultSeverity].accentClasses;
            const regionText =
              preset.defaultBodyRegions.length > 0
                ? preset.defaultBodyRegions.map((item) => item.region).join(', ')
                : 'Recovery / check-in';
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
                  {regionText}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

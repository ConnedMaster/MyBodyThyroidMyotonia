import type { Environment } from '../domain/types';

interface EnvironmentPickerProps {
  idPrefix: string;
  legend: string;
  places: string[];
  exposures: string[];
  value: Environment | undefined;
  onChange: (next: Environment | undefined) => void;
}

function mergeOptions(options: string[], active: string[]): string[] {
  const seen = new Set(options);
  const merged = [...options];
  for (const item of active) {
    if (item && !seen.has(item)) {
      seen.add(item);
      merged.push(item);
    }
  }
  return merged;
}

export function EnvironmentPicker({
  idPrefix,
  legend,
  places,
  exposures,
  value,
  onChange,
}: EnvironmentPickerProps) {
  const currentPlace = value?.place;
  const currentExposures = value?.exposures ?? [];
  const currentDetail = value?.detail ?? '';

  const placeOptions = mergeOptions(places, currentPlace ? [currentPlace] : []);
  const exposureOptions = mergeOptions(exposures, currentExposures);

  const emit = (next: Environment) => {
    const hasContent =
      Boolean(next.place) ||
      next.exposures.length > 0 ||
      Boolean(next.detail && next.detail.trim().length > 0);
    onChange(hasContent ? next : undefined);
  };

  const togglePlace = (place: string) => {
    emit({
      place: currentPlace === place ? undefined : place,
      exposures: currentExposures,
      detail: currentDetail,
    });
  };

  const toggleExposure = (exposure: string) => {
    const nextExposures = currentExposures.includes(exposure)
      ? currentExposures.filter((item) => item !== exposure)
      : [...currentExposures, exposure];
    emit({
      place: currentPlace,
      exposures: nextExposures,
      detail: currentDetail,
    });
  };

  const chipClasses = (selected: boolean) =>
    `min-h-12 cursor-pointer rounded-xl border px-3.5 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
      selected
        ? 'border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-slate-950'
        : 'app-surface-card hover:opacity-90'
    }`;

  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-semibold">{legend}</legend>

      <div className="space-y-1.5">
        <p
          id={`${idPrefix}-place-label`}
          className="text-xs font-medium app-text-secondary"
        >
          Place
        </p>
        <div
          role="group"
          aria-labelledby={`${idPrefix}-place-label`}
          className="flex flex-wrap gap-2"
        >
          {placeOptions.map((place) => {
            const selected = currentPlace === place;
            return (
              <button
                key={place}
                type="button"
                aria-pressed={selected}
                onClick={() => togglePlace(place)}
                className={chipClasses(selected)}
              >
                {place}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <p
          id={`${idPrefix}-exposure-label`}
          className="text-xs font-medium app-text-secondary"
        >
          Exposure condition
        </p>
        <div
          role="group"
          aria-labelledby={`${idPrefix}-exposure-label`}
          className="flex flex-wrap gap-2"
        >
          {exposureOptions.map((exposure) => {
            const selected = currentExposures.includes(exposure);
            return (
              <button
                key={exposure}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleExposure(exposure)}
                className={chipClasses(selected)}
              >
                {exposure}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1">
        <label
          htmlFor={`${idPrefix}-detail`}
          className="block text-xs font-medium app-text-secondary"
        >
          Exposure detail (optional)
        </label>
        <input
          id={`${idPrefix}-detail`}
          type="text"
          value={currentDetail}
          onChange={(event) =>
            emit({
              place: currentPlace,
              exposures: currentExposures,
              detail: event.target.value,
            })
          }
          placeholder="e.g., seated directly in front of air conditioning"
          className="app-surface-card min-h-12 w-full rounded-xl border px-3.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
        />
      </div>
    </fieldset>
  );
}

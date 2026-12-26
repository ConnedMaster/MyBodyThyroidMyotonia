import { ShieldCheck, Smartphone } from 'lucide-react';
import { SettingsBodyProfileSection } from '../components/SettingsBodyProfileSection';
import { SettingsPresetsSection } from '../components/SettingsPresetsSection';
import { SettingsVocabularySection } from '../components/SettingsVocabularySection';
import type {
  BodyProfileEntry,
  Preset,
  VocabularySettings,
} from '../domain/types';
import type { PersistenceStatus } from '../platform/storagePersistence';

interface SettingsViewProps {
  persistenceStatus: PersistenceStatus;
  presets: Preset[];
  bodyProfile: BodyProfileEntry[];
  vocabulary: VocabularySettings | null;
  onCreatePreset: () => void;
  onEditPreset: (preset: Preset) => void;
  onReorderPresets: (orderedIds: string[]) => Promise<void>;
  onDeletePreset: (presetId: string) => void;
  onCreateBodyProfileEntry: () => void;
  onEditBodyProfileEntry: (entry: BodyProfileEntry) => void;
  onDeleteBodyProfileEntry: (entryId: string) => void;
  onUpdateVocabulary: (next: VocabularySettings) => Promise<boolean>;
}

const PERSISTENCE_DISPLAY: Record<
  PersistenceStatus,
  { heading: string; detail: string }
> = {
  pending: {
    heading: 'Checking local storage status…',
    detail: 'Requesting persistent on-device IndexedDB storage from your browser.',
  },
  granted: {
    heading: 'Persistent storage enabled',
    detail:
      'Your browser granted persistent local storage. All Episodes stay exclusively on this device with zero backend calls.',
  },
  denied: {
    heading: 'Standard browser storage active',
    detail:
      'Safari may clear unused web data after 7 days unless you install this app to your Home Screen.',
  },
  unsupported: {
    heading: 'Persistent storage request unavailable',
    detail:
      'Your browser did not expose persistent storage controls. Install this app to your iOS Home Screen for better offline retention.',
  },
};

export function SettingsView({
  persistenceStatus,
  presets,
  bodyProfile,
  vocabulary,
  onCreatePreset,
  onEditPreset,
  onReorderPresets,
  onDeletePreset,
  onCreateBodyProfileEntry,
  onEditBodyProfileEntry,
  onDeleteBodyProfileEntry,
  onUpdateVocabulary,
}: SettingsViewProps) {
  const statusCopy = PERSISTENCE_DISPLAY[persistenceStatus];

  return (
    <section aria-labelledby="settings-heading" className="space-y-4">
      <div>
        <h2 id="settings-heading" className="text-base font-semibold">
          Settings &amp; Data
        </h2>
        <p className="text-sm app-text-secondary">
          100% local-only storage — zero accounts, servers, or telemetry.
        </p>
      </div>

      <SettingsPresetsSection
        presets={presets}
        disabled={!vocabulary}
        onCreatePreset={onCreatePreset}
        onEditPreset={onEditPreset}
        onReorderPresets={onReorderPresets}
        onDeletePreset={onDeletePreset}
      />

      <SettingsBodyProfileSection
        entries={bodyProfile}
        disabled={!vocabulary}
        onCreateEntry={onCreateBodyProfileEntry}
        onEditEntry={onEditBodyProfileEntry}
        onDeleteEntry={onDeleteBodyProfileEntry}
      />

      <SettingsVocabularySection
        vocabulary={vocabulary}
        onUpdateVocabulary={onUpdateVocabulary}
      />

      <article className="app-surface-card space-y-2 rounded-xl border p-4 shadow-xs">
        <div className="flex items-center gap-2">
          <ShieldCheck
            aria-hidden="true"
            className="h-5 w-5 shrink-0 text-teal-700 dark:text-teal-300"
          />
          <h3 className="text-sm font-semibold">On-Device Storage Status</h3>
        </div>
        <p className="text-sm font-medium">{statusCopy.heading}</p>
        <p className="text-xs app-text-secondary">{statusCopy.detail}</p>
      </article>

      <article className="app-surface-card space-y-3 rounded-xl border p-4 shadow-xs">
        <div className="flex items-center gap-2">
          <Smartphone
            aria-hidden="true"
            className="h-5 w-5 shrink-0 text-teal-700 dark:text-teal-300"
          />
          <h3 className="text-sm font-semibold">
            Add to Home Screen (iOS Safari)
          </h3>
        </div>
        <p className="text-xs app-text-secondary">
          Installing to your iPhone Home Screen makes the app open instantly
          offline and helps protect local records from Safari storage eviction.
        </p>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm">
          <li>Open this app in Safari on your iPhone.</li>
          <li>
            Tap the <span className="font-semibold">Share</span> button in the
            Safari toolbar.
          </li>
          <li>
            Scroll down and tap{' '}
            <span className="font-semibold">Add to Home Screen</span>, then tap{' '}
            <span className="font-semibold">Add</span>.
          </li>
          <li>
            Launch the installed app directly from your Home Screen when
            recording Episodes.
          </li>
        </ol>
      </article>
    </section>
  );
}

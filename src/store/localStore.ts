import Dexie, { type EntityTable } from 'dexie';
import {
  formatDateKey,
  formatLocalDateTime,
  formatTimeHHMM,
  systemClock,
  type Clock,
} from '../domain/clock';
import { STARTER_PRESETS, STARTER_VOCABULARY } from '../domain/defaults';
import {
  normalizeBodyProfileEntryInput,
  type BodyProfileEntryInput,
} from '../domain/bodyProfile';
import {
  compareEpisodesReverseChronological,
  compareRecordsReverseChronological,
  normalizeEpisodeDetailsInput,
  type EpisodeDetailsInput,
  type NormalizedEpisodeDetailsInput,
} from '../domain/episodes';
import {
  normalizeJournalEntryInput,
  type JournalEntryInput,
} from '../domain/journalEntries';
import { normalizePresetInput, type PresetInput } from '../domain/presets';
import type {
  AppMetadata,
  BodyProfileEntry,
  DietaryFactor,
  Environment,
  Episode,
  EpisodeBodyRegion,
  JournalEntry,
  Preset,
  Recovery,
  VocabularySettings,
} from '../domain/types';

class TrackerDatabase extends Dexie {
  episodes!: EntityTable<Episode, 'id'>;
  journalEntries!: EntityTable<JournalEntry, 'id'>;
  presets!: EntityTable<Preset, 'id'>;
  bodyProfile!: EntityTable<BodyProfileEntry, 'id'>;
  vocabulary!: EntityTable<VocabularySettings, 'id'>;
  metadata!: EntityTable<AppMetadata, 'id'>;

  constructor(dbName: string) {
    super(dbName);
    this.version(1).stores({
      episodes: 'id, date, createdAt, isDraft',
      presets: 'id, order',
      bodyProfile: 'id, region',
      vocabulary: 'id',
      metadata: 'id',
    });
    this.version(2).stores({
      journalEntries: 'id, date, createdAt',
    });
  }
}

export type OngoingEpisodeAction = 'worsened' | 'ended' | 'recovered';

export interface LocalStore {
  initialize(): Promise<void>;
  listPresets(): Promise<Preset[]>;
  listEpisodes(): Promise<Episode[]>;
  listJournalEntries(): Promise<JournalEntry[]>;
  listBodyProfile(): Promise<BodyProfileEntry[]>;
  getVocabulary(): Promise<VocabularySettings>;
  createDraftFromPreset(presetId: string): Promise<Episode>;
  createEpisode(input: EpisodeDetailsInput): Promise<Episode>;
  updateEpisode(
    episodeId: string,
    input: EpisodeDetailsInput,
  ): Promise<Episode>;
  applyOngoingEpisodeAction(
    episodeId: string,
    action: OngoingEpisodeAction,
  ): Promise<Episode>;
  markEpisodeReviewed(episodeId: string): Promise<Episode>;
  deleteEpisode(episodeId: string): Promise<void>;
  createJournalEntry(input: JournalEntryInput): Promise<JournalEntry>;
  updateJournalEntry(
    entryId: string,
    input: JournalEntryInput,
  ): Promise<JournalEntry>;
  deleteJournalEntry(entryId: string): Promise<void>;
  createPreset(input: PresetInput): Promise<Preset>;
  updatePreset(presetId: string, input: PresetInput): Promise<Preset>;
  reorderPresets(orderedIds: string[]): Promise<Preset[]>;
  deletePreset(presetId: string): Promise<void>;
  createBodyProfileEntry(
    input: BodyProfileEntryInput,
  ): Promise<BodyProfileEntry>;
  updateBodyProfileEntry(
    entryId: string,
    input: BodyProfileEntryInput,
  ): Promise<BodyProfileEntry>;
  deleteBodyProfileEntry(entryId: string): Promise<void>;
  updateVocabulary(vocabulary: VocabularySettings): Promise<VocabularySettings>;
  destroy(): Promise<void>;
}

export interface CreateLocalStoreOptions {
  dbName?: string;
  clock?: Clock;
  generateId?: () => string;
}

function cloneBodyRegions(regions: EpisodeBodyRegion[]): EpisodeBodyRegion[] {
  return regions.map((item) => ({ ...item }));
}

function cloneEnvironment(
  environment: Environment | undefined,
): Environment | undefined {
  if (!environment) {
    return undefined;
  }
  const cloned: Environment = {
    exposures: [...environment.exposures],
  };
  if (environment.place !== undefined) {
    cloned.place = environment.place;
  }
  if (environment.detail !== undefined) {
    cloned.detail = environment.detail;
  }
  return cloned;
}

function cloneDietaryFactors(factors: DietaryFactor[]): DietaryFactor[] {
  return factors.map((item) => ({ ...item }));
}

function cloneRecovery(recovery: Recovery | undefined): Recovery | undefined {
  if (!recovery) {
    return undefined;
  }
  const cloned: Recovery = { level: recovery.level };
  const environment = cloneEnvironment(recovery.environment);
  if (environment) {
    cloned.environment = environment;
  }
  if (recovery.notes !== undefined) {
    cloned.notes = recovery.notes;
  }
  return cloned;
}

function assemblePresetRecord(
  id: string,
  order: number,
  source: PresetInput,
): Preset {
  const preset: Preset = {
    id,
    order,
    label: source.label,
    defaultSeverity: source.defaultSeverity,
    defaultProgression: source.defaultProgression,
    defaultDurationMode: source.defaultDurationMode,
    defaultBodyRegions: cloneBodyRegions(source.defaultBodyRegions),
    defaultTriggers: [...source.defaultTriggers],
  };
  if (source.defaultDurationLabel !== undefined) {
    preset.defaultDurationLabel = source.defaultDurationLabel;
  }
  const environment = cloneEnvironment(source.defaultEnvironment);
  if (environment) {
    preset.defaultEnvironment = environment;
  }
  if (source.defaultRecoveryLevel !== undefined) {
    preset.defaultRecoveryLevel = source.defaultRecoveryLevel;
  }
  return preset;
}

function clonePreset(preset: Preset): Preset {
  return assemblePresetRecord(preset.id, preset.order, preset);
}

function buildPresetRecord(
  id: string,
  order: number,
  input: PresetInput,
): Preset {
  return assemblePresetRecord(id, order, normalizePresetInput(input));
}

function cloneVocabulary(vocab: VocabularySettings): VocabularySettings {
  return {
    id: 'default',
    bodyRegions: [...vocab.bodyRegions],
    environmentPlaces: [...vocab.environmentPlaces],
    environmentExposures: [...vocab.environmentExposures],
    triggers: [...vocab.triggers],
    functionalImpacts: [...vocab.functionalImpacts],
    helpfulDietaryFactors: [...vocab.helpfulDietaryFactors],
    cautionDietaryFactors: [...vocab.cautionDietaryFactors],
  };
}

function cloneNormalizedDetails(
  input: EpisodeDetailsInput,
): NormalizedEpisodeDetailsInput {
  const normalized = normalizeEpisodeDetailsInput(input);
  const cloned: NormalizedEpisodeDetailsInput = {
    ...normalized,
    bodyRegions: cloneBodyRegions(normalized.bodyRegions),
    triggers: [...normalized.triggers],
    functionalImpacts: [...normalized.functionalImpacts],
    dietaryFactors: cloneDietaryFactors(normalized.dietaryFactors),
  };
  const environment = cloneEnvironment(normalized.environment);
  if (environment) {
    cloned.environment = environment;
  }
  const recovery = cloneRecovery(normalized.recovery);
  if (recovery) {
    cloned.recovery = recovery;
  }
  return cloned;
}

function buildBodyProfileRecord(
  id: string,
  updatedAt: string,
  input: BodyProfileEntryInput,
): BodyProfileEntry {
  const normalized = normalizeBodyProfileEntryInput(input);
  return {
    id,
    region: normalized.region,
    context: normalized.context,
    onsetAndTrigger: normalized.onsetAndTrigger,
    frequency: normalized.frequency,
    updatedAt,
  };
}

function buildJournalEntryRecord(
  id: string,
  createdAt: string,
  updatedAt: string,
  input: JournalEntryInput,
): JournalEntry {
  const normalized = normalizeJournalEntryInput(input);
  const entry: JournalEntry = {
    id,
    createdAt,
    updatedAt,
    date: normalized.date,
    timeMode: normalized.timeMode,
    dietaryFactors: cloneDietaryFactors(normalized.dietaryFactors),
    content: normalized.content,
  };
  if (normalized.startTime !== undefined) {
    entry.startTime = normalized.startTime;
  }
  if (normalized.approximateTime !== undefined) {
    entry.approximateTime = normalized.approximateTime;
  }
  if (normalized.foodNotes !== undefined) {
    entry.foodNotes = normalized.foodNotes;
  }
  return entry;
}

export function createLocalStore(
  options: CreateLocalStoreOptions = {},
): LocalStore {
  const dbName = options.dbName ?? 'MyBodyThyroidMyotoniaDB';
  const clock = options.clock ?? systemClock;
  const generateId = options.generateId ?? (() => crypto.randomUUID());
  const db = new TrackerDatabase(dbName);
  let initPromise: Promise<void> | null = null;

  return {
    async initialize(): Promise<void> {
      if (!initPromise) {
        initPromise = db
          .transaction('rw', [db.metadata, db.presets, db.vocabulary], async () => {
            const existingMeta = await db.metadata.get('app');
            if (existingMeta) {
              return;
            }
            const seededAt = clock.now().toISOString();
            await db.presets.bulkPut(STARTER_PRESETS.map(clonePreset));
            await db.vocabulary.put(cloneVocabulary(STARTER_VOCABULARY));
            await db.metadata.put({ id: 'app', seededAt });
          })
          .catch((error) => {
            initPromise = null;
            throw error;
          });
      }
      return initPromise;
    },

    async listPresets(): Promise<Preset[]> {
      return db.presets.orderBy('order').toArray();
    },

    async listEpisodes(): Promise<Episode[]> {
      const episodes = await db.episodes.toArray();
      return episodes.sort(compareEpisodesReverseChronological);
    },

    async listJournalEntries(): Promise<JournalEntry[]> {
      const entries = await db.journalEntries.toArray();
      return entries.sort(compareRecordsReverseChronological);
    },

    async listBodyProfile(): Promise<BodyProfileEntry[]> {
      return db.bodyProfile.toArray();
    },

    async getVocabulary(): Promise<VocabularySettings> {
      const saved = await db.vocabulary.get('default');
      if (!saved) {
        throw new Error('Vocabulary settings have not been initialized.');
      }
      return saved;
    },

    async createDraftFromPreset(presetId: string): Promise<Episode> {
      return db.transaction('rw', [db.presets, db.episodes, db.metadata], async () => {
        const preset = await db.presets.get(presetId);
        if (!preset) {
          throw new Error(`Preset "${presetId}" was not found.`);
        }

        const now = clock.now();
        const nowIso = now.toISOString();
        const draft: Episode = {
          id: generateId(),
          createdAt: nowIso,
          updatedAt: nowIso,
          isDraft: true,
          presetLabel: preset.label,
          date: formatDateKey(now),
          timeMode: 'exact',
          startTime: formatTimeHHMM(now),
          durationMode: preset.defaultDurationMode,
          isOngoing: preset.defaultDurationMode === 'ongoing',
          severity: preset.defaultSeverity,
          progression: preset.defaultProgression,
          bodyRegions: cloneBodyRegions(preset.defaultBodyRegions),
          triggers: [...preset.defaultTriggers],
          functionalImpacts: [],
          dietaryFactors: [],
          rescueMedications: [],
        };
        if (preset.defaultDurationLabel !== undefined) {
          draft.durationLabel = preset.defaultDurationLabel;
        }
        const environment = cloneEnvironment(preset.defaultEnvironment);
        if (environment) {
          draft.environment = environment;
        }
        if (preset.defaultRecoveryLevel !== undefined) {
          draft.recovery = { level: preset.defaultRecoveryLevel };
        }

        await db.episodes.add(draft);
        await db.metadata.update('app', { lastModifiedAt: nowIso });
        return draft;
      });
    },

    async createEpisode(input: EpisodeDetailsInput): Promise<Episode> {
      return db.transaction('rw', [db.episodes, db.metadata], async () => {
        const nowIso = clock.now().toISOString();
        const details = cloneNormalizedDetails(input);
        const episode: Episode = {
          id: generateId(),
          createdAt: nowIso,
          updatedAt: nowIso,
          isDraft: false,
          rescueMedications: [],
          ...details,
        };

        await db.episodes.add(episode);
        await db.metadata.update('app', { lastModifiedAt: nowIso });
        return episode;
      });
    },

    async updateEpisode(
      episodeId: string,
      input: EpisodeDetailsInput,
    ): Promise<Episode> {
      return db.transaction('rw', [db.episodes, db.metadata], async () => {
        const existing = await db.episodes.get(episodeId);
        if (!existing) {
          throw new Error(`Episode "${episodeId}" was not found.`);
        }

        const nowIso = clock.now().toISOString();
        const details = cloneNormalizedDetails(input);
        const updated: Episode = {
          id: existing.id,
          createdAt: existing.createdAt,
          updatedAt: nowIso,
          isDraft: false,
          rescueMedications: existing.rescueMedications.map((med) => ({ ...med })),
          ...details,
        };
        if (existing.presetLabel !== undefined) {
          updated.presetLabel = existing.presetLabel;
        }

        await db.episodes.put(updated);
        await db.metadata.update('app', { lastModifiedAt: nowIso });
        return updated;
      });
    },

    async applyOngoingEpisodeAction(
      episodeId: string,
      action: OngoingEpisodeAction,
    ): Promise<Episode> {
      return db.transaction('rw', [db.episodes, db.metadata], async () => {
        const existing = await db.episodes.get(episodeId);
        if (!existing) {
          throw new Error(`Episode "${episodeId}" was not found.`);
        }

        const now = clock.now();
        const nowIso = now.toISOString();
        const endedAt = formatLocalDateTime(now);
        const existingRecovery = cloneRecovery(existing.recovery);
        const updated: Episode = {
          id: existing.id,
          createdAt: existing.createdAt,
          updatedAt: nowIso,
          isDraft: existing.isDraft,
          date: existing.date,
          timeMode: existing.timeMode,
          durationMode: 'ongoing',
          isOngoing: action === 'worsened',
          severity: existing.severity,
          progression: action === 'worsened' ? 'worsened' : existing.progression,
          bodyRegions: cloneBodyRegions(existing.bodyRegions),
          triggers: [...existing.triggers],
          functionalImpacts: [...existing.functionalImpacts],
          dietaryFactors: cloneDietaryFactors(existing.dietaryFactors),
          rescueMedications: existing.rescueMedications.map((med) => ({ ...med })),
        };
        if (existing.presetLabel !== undefined) {
          updated.presetLabel = existing.presetLabel;
        }
        if (existing.startTime !== undefined) {
          updated.startTime = existing.startTime;
        }
        if (existing.endTime !== undefined) {
          updated.endTime = existing.endTime;
        }
        if (existing.approximateTime !== undefined) {
          updated.approximateTime = existing.approximateTime;
        }
        const existingEnvironment = cloneEnvironment(existing.environment);
        if (existingEnvironment) {
          updated.environment = existingEnvironment;
        }
        if (existing.functionalNotes !== undefined) {
          updated.functionalNotes = existing.functionalNotes;
        }
        if (existing.foodNotes !== undefined) {
          updated.foodNotes = existing.foodNotes;
        }
        if (existing.notes !== undefined) {
          updated.notes = existing.notes;
        }
        if (action === 'ended') {
          updated.endedAt = endedAt;
          if (existingRecovery) {
            updated.recovery = existingRecovery;
          }
        } else if (action === 'recovered') {
          updated.endedAt = endedAt;
          updated.recovery = existingRecovery
            ? { ...existingRecovery, level: 'full' }
            : { level: 'full' };
        } else if (existingRecovery) {
          updated.recovery = existingRecovery;
        }

        await db.episodes.put(updated);
        await db.metadata.update('app', { lastModifiedAt: nowIso });
        return updated;
      });
    },

    async markEpisodeReviewed(episodeId: string): Promise<Episode> {
      return db.transaction('rw', [db.episodes, db.metadata], async () => {
        const existing = await db.episodes.get(episodeId);
        if (!existing) {
          throw new Error(`Episode "${episodeId}" was not found.`);
        }

        const nowIso = clock.now().toISOString();
        const reviewed: Episode = {
          ...existing,
          isDraft: false,
          updatedAt: nowIso,
        };

        await db.episodes.put(reviewed);
        await db.metadata.update('app', { lastModifiedAt: nowIso });
        return reviewed;
      });
    },

    async deleteEpisode(episodeId: string): Promise<void> {
      await db.transaction('rw', [db.episodes, db.metadata], async () => {
        await db.episodes.delete(episodeId);
        await db.metadata.update('app', {
          lastModifiedAt: clock.now().toISOString(),
        });
      });
    },

    async createJournalEntry(input: JournalEntryInput): Promise<JournalEntry> {
      return db.transaction(
        'rw',
        [db.journalEntries, db.metadata],
        async () => {
          const nowIso = clock.now().toISOString();
          const entry = buildJournalEntryRecord(
            generateId(),
            nowIso,
            nowIso,
            input,
          );
          await db.journalEntries.add(entry);
          await db.metadata.update('app', { lastModifiedAt: nowIso });
          return entry;
        },
      );
    },

    async updateJournalEntry(
      entryId: string,
      input: JournalEntryInput,
    ): Promise<JournalEntry> {
      return db.transaction(
        'rw',
        [db.journalEntries, db.metadata],
        async () => {
          const existing = await db.journalEntries.get(entryId);
          if (!existing) {
            throw new Error(`Journal Entry "${entryId}" was not found.`);
          }
          const nowIso = clock.now().toISOString();
          const updated = buildJournalEntryRecord(
            existing.id,
            existing.createdAt,
            nowIso,
            input,
          );
          await db.journalEntries.put(updated);
          await db.metadata.update('app', { lastModifiedAt: nowIso });
          return updated;
        },
      );
    },

    async deleteJournalEntry(entryId: string): Promise<void> {
      await db.transaction(
        'rw',
        [db.journalEntries, db.metadata],
        async () => {
          await db.journalEntries.delete(entryId);
          await db.metadata.update('app', {
            lastModifiedAt: clock.now().toISOString(),
          });
        },
      );
    },

    async createPreset(input: PresetInput): Promise<Preset> {
      return db.transaction('rw', [db.presets, db.metadata], async () => {
        const existing = await db.presets.toArray();
        const maxOrder = existing.reduce(
          (max, item) => (item.order > max ? item.order : max),
          -1,
        );
        const preset = buildPresetRecord(generateId(), maxOrder + 1, input);
        await db.presets.add(preset);
        await db.metadata.update('app', {
          lastModifiedAt: clock.now().toISOString(),
        });
        return preset;
      });
    },

    async updatePreset(presetId: string, input: PresetInput): Promise<Preset> {
      return db.transaction('rw', [db.presets, db.metadata], async () => {
        const existing = await db.presets.get(presetId);
        if (!existing) {
          throw new Error(`Preset "${presetId}" was not found.`);
        }
        const updated = buildPresetRecord(existing.id, existing.order, input);
        await db.presets.put(updated);
        await db.metadata.update('app', {
          lastModifiedAt: clock.now().toISOString(),
        });
        return updated;
      });
    },

    async reorderPresets(orderedIds: string[]): Promise<Preset[]> {
      return db.transaction('rw', [db.presets, db.metadata], async () => {
        const existing = await db.presets.orderBy('order').toArray();
        const byId = new Map(existing.map((preset) => [preset.id, preset]));
        const ordered: Preset[] = [];
        const seen = new Set<string>();

        for (const id of orderedIds) {
          const found = byId.get(id);
          if (found && !seen.has(id)) {
            seen.add(id);
            ordered.push(found);
          }
        }
        for (const preset of existing) {
          if (!seen.has(preset.id)) {
            ordered.push(preset);
          }
        }

        const reindexed = ordered.map((preset, index) => ({
          ...clonePreset(preset),
          order: index,
        }));
        await db.presets.bulkPut(reindexed);
        await db.metadata.update('app', {
          lastModifiedAt: clock.now().toISOString(),
        });
        return reindexed;
      });
    },

    async deletePreset(presetId: string): Promise<void> {
      await db.transaction('rw', [db.presets, db.metadata], async () => {
        await db.presets.delete(presetId);
        const remaining = await db.presets.orderBy('order').toArray();
        const reindexed = remaining.map((preset, index) => ({
          ...clonePreset(preset),
          order: index,
        }));
        if (reindexed.length > 0) {
          await db.presets.bulkPut(reindexed);
        }
        await db.metadata.update('app', {
          lastModifiedAt: clock.now().toISOString(),
        });
      });
    },

    async createBodyProfileEntry(
      input: BodyProfileEntryInput,
    ): Promise<BodyProfileEntry> {
      return db.transaction('rw', [db.bodyProfile, db.metadata], async () => {
        const nowIso = clock.now().toISOString();
        const entry = buildBodyProfileRecord(generateId(), nowIso, input);
        await db.bodyProfile.add(entry);
        await db.metadata.update('app', { lastModifiedAt: nowIso });
        return entry;
      });
    },

    async updateBodyProfileEntry(
      entryId: string,
      input: BodyProfileEntryInput,
    ): Promise<BodyProfileEntry> {
      return db.transaction('rw', [db.bodyProfile, db.metadata], async () => {
        const existing = await db.bodyProfile.get(entryId);
        if (!existing) {
          throw new Error(`Body Profile entry "${entryId}" was not found.`);
        }
        const nowIso = clock.now().toISOString();
        const updated = buildBodyProfileRecord(existing.id, nowIso, input);
        await db.bodyProfile.put(updated);
        await db.metadata.update('app', { lastModifiedAt: nowIso });
        return updated;
      });
    },

    async deleteBodyProfileEntry(entryId: string): Promise<void> {
      await db.transaction('rw', [db.bodyProfile, db.metadata], async () => {
        await db.bodyProfile.delete(entryId);
        await db.metadata.update('app', {
          lastModifiedAt: clock.now().toISOString(),
        });
      });
    },

    async updateVocabulary(
      vocabulary: VocabularySettings,
    ): Promise<VocabularySettings> {
      return db.transaction('rw', [db.vocabulary, db.metadata], async () => {
        const cloned = cloneVocabulary(vocabulary);
        await db.vocabulary.put(cloned);
        await db.metadata.update('app', {
          lastModifiedAt: clock.now().toISOString(),
        });
        return cloned;
      });
    },

    async destroy(): Promise<void> {
      db.close();
      await Dexie.delete(dbName);
    },
  };
}

let defaultStore: LocalStore | null = null;

export function getDefaultLocalStore(): LocalStore {
  if (!defaultStore) {
    defaultStore = createLocalStore();
  }
  return defaultStore;
}

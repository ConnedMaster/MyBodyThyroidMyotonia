import Dexie, { type EntityTable } from 'dexie';
import {
  formatDateKey,
  formatTimeHHMM,
  systemClock,
  type Clock,
} from '../domain/clock';
import { STARTER_PRESETS, STARTER_VOCABULARY } from '../domain/defaults';
import {
  compareEpisodesReverseChronological,
  normalizeEpisodeDetailsInput,
  type EpisodeDetailsInput,
} from '../domain/episodes';
import type {
  AppMetadata,
  BodyProfileEntry,
  DietaryFactor,
  Environment,
  Episode,
  EpisodeBodyRegion,
  Preset,
  Recovery,
  VocabularySettings,
} from '../domain/types';

class TrackerDatabase extends Dexie {
  episodes!: EntityTable<Episode, 'id'>;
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
  }
}

export interface LocalStore {
  initialize(): Promise<void>;
  listPresets(): Promise<Preset[]>;
  listEpisodes(): Promise<Episode[]>;
  listBodyProfile(): Promise<BodyProfileEntry[]>;
  getVocabulary(): Promise<VocabularySettings>;
  createDraftFromPreset(presetId: string): Promise<Episode>;
  createEpisode(input: EpisodeDetailsInput): Promise<Episode>;
  updateEpisode(
    episodeId: string,
    input: EpisodeDetailsInput,
  ): Promise<Episode>;
  markEpisodeReviewed(episodeId: string): Promise<Episode>;
  deleteEpisode(episodeId: string): Promise<void>;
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
  return {
    ...environment,
    exposures: [...environment.exposures],
  };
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

function clonePreset(preset: Preset): Preset {
  return {
    ...preset,
    defaultBodyRegions: cloneBodyRegions(preset.defaultBodyRegions),
    defaultTriggers: [...preset.defaultTriggers],
    defaultEnvironment: cloneEnvironment(preset.defaultEnvironment),
  };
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
): EpisodeDetailsInput {
  const normalized = normalizeEpisodeDetailsInput(input);
  const cloned: EpisodeDetailsInput = {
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
          durationLabel: preset.defaultDurationLabel,
          isOngoing: preset.defaultDurationMode === 'ongoing',
          severity: preset.defaultSeverity,
          progression: preset.defaultProgression,
          bodyRegions: cloneBodyRegions(preset.defaultBodyRegions),
          environment: cloneEnvironment(preset.defaultEnvironment),
          triggers: [...preset.defaultTriggers],
          functionalImpacts: [],
          dietaryFactors: [],
          recovery: preset.defaultRecoveryLevel
            ? { level: preset.defaultRecoveryLevel }
            : undefined,
          rescueMedications: [],
        };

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
          durationMode: 'milestone',
          isOngoing: false,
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
          presetLabel: existing.presetLabel,
          durationMode: existing.durationMode,
          durationLabel: existing.durationLabel,
          isOngoing: existing.isOngoing,
          endedAt: existing.endedAt,
          rescueMedications: existing.rescueMedications.map((med) => ({ ...med })),
          ...details,
        };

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

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { createLocalStore, type LocalStore } from './store/localStore';
import { createFakeClock } from './test/fakeClock';

let activeStores: LocalStore[] = [];

function createTestStore(clock = createFakeClock('2026-11-14T09:00:00')) {
  const dbName = `test-db-${crypto.randomUUID()}`;
  const store = createLocalStore({ dbName, clock });
  activeStores.push(store);
  return { store, clock, dbName };
}

afterEach(async () => {
  await Promise.all(activeStores.map((store) => store.destroy()));
  activeStores = [];
});

async function openTab(
  user: ReturnType<typeof userEvent.setup>,
  label: RegExp,
) {
  await user.click(
    within(screen.getByRole('navigation', { name: /primary/i })).getByRole(
      'button',
      { name: label },
    ),
  );
}

describe('Editable Presets & custom vocabulary management (#5)', () => {
  it('creates a custom Preset with full defaults, syncs to Home, reorders Presets, persists across reload, and protects unsaved Preset edits', async () => {
    const clock = createFakeClock('2026-11-14T09:15:00');
    const { store, dbName } = createTestStore(clock);
    const user = userEvent.setup();

    const { unmount } = render(
      <App
        store={store}
        clock={clock}
        requestPersistence={vi.fn().mockResolvedValue('granted')}
      />,
    );

    await screen.findByRole('button', { name: /weakened legs/i });
    await openTab(user, /settings & data/i);

    await user.click(
      await screen.findByRole('button', { name: /new preset/i }),
    );
    const editor = await screen.findByRole('dialog', { name: /new preset/i });

    // Validation requires a Preset label
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    expect(await within(editor).findByRole('alert')).toHaveTextContent(
      /enter a label/i,
    );

    await user.type(
      within(editor).getByLabelText(/preset label/i),
      'Cold Commute Stiffness',
    );
    await user.click(
      within(
        within(editor).getByRole('group', { name: /default severity/i }),
      ).getByRole('button', { name: /^slight$/i }),
    );
    await user.click(
      within(
        within(editor).getByRole('group', { name: /default progression/i }),
      ).getByRole('button', { name: /^carry-over$/i }),
    );
    await user.click(
      within(editor).getByRole('button', { name: /until back home/i }),
    );
    await user.click(
      within(
        within(editor).getByRole('group', { name: /default body regions/i }),
      ).getByRole('button', { name: /^hands$/i }),
    );
    await user.click(
      within(
        within(editor).getByRole('group', { name: /default triggers/i }),
      ).getByRole('button', { name: /^cold exposure$/i }),
    );
    const envGroup = within(editor).getByRole('group', {
      name: /default environment/i,
    });
    await user.click(
      within(envGroup).getByRole('button', { name: /commute \/ vehicle/i }),
    );
    await user.click(
      within(envGroup).getByRole('button', { name: /direct a\/c/i }),
    );
    await user.type(
      within(envGroup).getByLabelText(/exposure detail/i),
      'Window seat vent',
    );
    await user.click(
      within(
        within(editor).getByRole('group', { name: /default recovery level/i }),
      ).getByRole('button', { name: /^slight$/i }),
    );

    // Dirty Escape triggers unsaved-changes confirmation; Keep editing retains input
    await user.keyboard('{Escape}');
    const discardDialog = await screen.findByRole('dialog', {
      name: /discard unsaved preset changes\?/i,
    });
    expect(
      within(discardDialog).getByRole('button', { name: /keep editing/i }),
    ).toHaveFocus();
    await user.click(
      within(discardDialog).getByRole('button', { name: /keep editing/i }),
    );
    expect(within(editor).getByLabelText(/preset label/i)).toHaveValue(
      'Cold Commute Stiffness',
    );

    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Move "Cold Commute Stiffness" up one slot and "Weakened Legs" down one slot
    await user.click(
      screen.getByRole('button', { name: /move cold commute stiffness up/i }),
    );
    await waitFor(async () => {
      const list = await store.listPresets();
      expect(list[5].label).toBe('Cold Commute Stiffness');
    });

    await user.click(
      screen.getByRole('button', { name: /move weakened legs down/i }),
    );
    await waitFor(async () => {
      const list = await store.listPresets();
      expect(list[0].label).toBe('Severe Weakness: Arms + Legs');
      expect(list[1].label).toBe('Weakened Legs');
    });

    // Switch to Home and tap the newly created Preset
    await openTab(user, /home/i);
    const homePresetButtons = screen
      .getAllByRole('button')
      .filter((btn) => !btn.closest('nav') && btn.textContent !== 'Detailed Episode');
    expect(homePresetButtons.map((btn) => btn.textContent)).toEqual([
      expect.stringMatching(/severe weakness: arms \+ legs/i),
      expect.stringMatching(/weakened legs/i),
      expect.stringMatching(/hand \/ grip stiffness/i),
      expect.stringMatching(/eyelids \/ face stuck/i),
      expect.stringMatching(/throat \/ tongue — cold/i),
      expect.stringMatching(/cold commute stiffness/i),
      expect.stringMatching(/unafflicted \/ recovered/i),
    ]);

    await user.click(
      screen.getByRole('button', { name: /cold commute stiffness/i }),
    );
    await waitFor(async () => {
      expect(await store.listEpisodes()).toHaveLength(1);
    });
    const [draft] = await store.listEpisodes();
    expect(draft).toMatchObject({
      isDraft: true,
      presetLabel: 'Cold Commute Stiffness',
      severity: 'slight',
      progression: 'carry_over',
      durationMode: 'milestone',
      durationLabel: 'Until back home',
      bodyRegions: [{ region: 'Hands' }],
      triggers: ['Cold Exposure'],
      environment: {
        place: 'Commute / Vehicle',
        exposures: ['Direct A/C'],
        detail: 'Window seat vent',
      },
      recovery: { level: 'slight' },
    });

    // Simulate reload and confirm order + custom Preset persisted
    unmount();
    const reloadedStore = createLocalStore({ dbName, clock });
    activeStores.push(reloadedStore);
    const reloadedPresets = await reloadedStore.listPresets();
    expect(reloadedPresets.map((p) => p.label)).toEqual([
      'Severe Weakness: Arms + Legs',
      'Weakened Legs',
      'Hand / Grip Stiffness',
      'Eyelids / Face Stuck',
      'Throat / Tongue — Cold',
      'Cold Commute Stiffness',
      'Unafflicted / Recovered',
    ]);
  }, 15000);

  it('preserves historical Episodes untouched when editing or deleting a Preset (with delete confirmation)', async () => {
    const clock = createFakeClock('2026-11-14T12:00:00');
    const { store } = createTestStore(clock);
    const user = userEvent.setup();

    render(
      <App
        store={store}
        clock={clock}
        requestPersistence={vi.fn().mockResolvedValue('granted')}
      />,
    );

    // Capture a Draft from "Weakened Legs"
    await user.click(
      await screen.findByRole('button', { name: /weakened legs/i }),
    );
    await waitFor(async () => {
      expect(await store.listEpisodes()).toHaveLength(1);
    });
    const [originalEpisode] = await store.listEpisodes();

    // Edit "Weakened Legs" in Settings
    await openTab(user, /settings & data/i);
    await user.click(
      await screen.findByRole('button', { name: /edit weakened legs/i }),
    );
    const editor = await screen.findByRole('dialog', { name: /edit preset/i });
    const labelInput = within(editor).getByLabelText(/preset label/i);
    await user.clear(labelInput);
    await user.type(labelInput, 'Renamed Calf Flare');
    await user.click(
      within(
        within(editor).getByRole('group', { name: /default severity/i }),
      ).getByRole('button', { name: /^severe$/i }),
    );
    await user.click(
      within(
        within(editor).getByRole('group', { name: /default body regions/i }),
      ).getByRole('button', { name: /^arms$/i }),
    );
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Historical Episode must remain 100% unchanged
    expect(await store.listEpisodes()).toEqual([originalEpisode]);

    // Delete the edited Preset — Cancel keeps it, confirming removes it
    await user.click(
      screen.getByRole('button', { name: /delete renamed calf flare/i }),
    );
    let deleteDialog = await screen.findByRole('dialog', {
      name: /delete this preset\?/i,
    });
    expect(
      within(deleteDialog).getByRole('button', { name: /^cancel$/i }),
    ).toHaveFocus();
    await user.click(
      within(deleteDialog).getByRole('button', { name: /^cancel$/i }),
    );
    expect(await store.listPresets()).toHaveLength(6);

    await user.click(
      screen.getByRole('button', { name: /delete renamed calf flare/i }),
    );
    deleteDialog = await screen.findByRole('dialog', {
      name: /delete this preset\?/i,
    });
    await user.click(
      within(deleteDialog).getByRole('button', { name: /^delete preset$/i }),
    );
    await waitFor(async () => {
      expect(await store.listPresets()).toHaveLength(5);
    });

    // Historical Episode is still completely unchanged in IndexedDB and on Timeline
    expect(await store.listEpisodes()).toEqual([originalEpisode]);

    await openTab(user, /home/i);
    expect(
      screen.queryByRole('button', { name: /renamed calf flare/i }),
    ).not.toBeInTheDocument();

    await openTab(user, /timeline/i);
    const item = await screen.findByRole('listitem');
    expect(
      within(item).getByRole('heading', { name: /weakened legs/i }),
    ).toBeInTheDocument();
    expect(within(item).getByText('Moderate')).toBeInTheDocument();
    expect(item).toHaveTextContent(/body regions:\s*legs/i);
  }, 15000);

  it('adds and removes custom options across all 7 vocabularies, surfaces additions immediately in editors, rejects duplicates, and never corrupts historical Episodes', async () => {
    const clock = createFakeClock('2026-11-14T16:30:00');
    const { store, dbName } = createTestStore(clock);
    const user = userEvent.setup();

    const { unmount } = render(
      <App
        store={store}
        clock={clock}
        requestPersistence={vi.fn().mockResolvedValue('granted')}
      />,
    );

    await screen.findByRole('button', { name: /weakened legs/i });
    await openTab(user, /settings & data/i);

    const additions: Array<{ label: string; value: string }> = [
      { label: 'Body Regions', value: 'Neck' },
      { label: 'Environment Places', value: 'Library' },
      { label: 'Environment Exposure Conditions', value: 'Humid Air' },
      { label: 'Triggers', value: 'Skipped Warm-up' },
      { label: 'Functional Impacts', value: 'Hard to Climb Bus Steps' },
      { label: 'Helpful Dietary Factors', value: 'Warm Broth' },
      { label: 'Caution Dietary Factors', value: 'Excessive Caffeine' },
    ];

    for (const entry of additions) {
      const input = await screen.findByLabelText(`Add ${entry.label} option`);
      const form = input.closest('form');
      if (!form) {
        throw new Error(`Missing form for ${entry.label}`);
      }
      await user.type(input, entry.value);
      await user.click(within(form).getByRole('button', { name: /^add$/i }));
      await waitFor(() => {
        expect(
          screen.getByRole('button', {
            name: `Remove ${entry.value} from ${entry.label}`,
          }),
        ).toBeInTheDocument();
      });
    }

    // Duplicate check (case-insensitive)
    const regionInput = screen.getByLabelText('Add Body Regions option');
    await user.type(regionInput, 'neck');
    await user.click(
      within(regionInput.closest('form')!).getByRole('button', {
        name: /^add$/i,
      }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(/already in this list/i);

    // Custom Body Region and Trigger appear immediately in Preset editor
    await user.click(screen.getByRole('button', { name: /new preset/i }));
    const presetEditor = await screen.findByRole('dialog', {
      name: /new preset/i,
    });
    expect(
      within(
        within(presetEditor).getByRole('group', {
          name: /default body regions/i,
        }),
      ).getByRole('button', { name: /^neck$/i }),
    ).toBeInTheDocument();
    expect(
      within(
        within(presetEditor).getByRole('group', { name: /default triggers/i }),
      ).getByRole('button', { name: /^skipped warm-up$/i }),
    ).toBeInTheDocument();
    expect(
      within(
        within(presetEditor).getByRole('group', {
          name: /default environment/i,
        }),
      ).getByRole('button', { name: /^library$/i }),
    ).toBeInTheDocument();
    await user.click(
      within(presetEditor).getByRole('button', { name: /^cancel$/i }),
    );

    // Record an Episode using all 7 newly added custom options
    await openTab(user, /home/i);
    await user.click(screen.getByRole('button', { name: /^detailed episode$/i }));
    const epEditor = await screen.findByRole('dialog', { name: /new episode/i });
    await user.click(
      within(
        within(epEditor).getByRole('group', { name: /^body regions$/i }),
      ).getByRole('button', { name: /^neck$/i }),
    );
    const epEnv = within(epEditor).getByRole('group', { name: /^environment$/i });
    await user.click(within(epEnv).getByRole('button', { name: /^library$/i }));
    await user.click(
      within(epEnv).getByRole('button', { name: /^humid air$/i }),
    );
    await user.click(
      within(
        within(epEditor).getByRole('group', { name: /^triggers$/i }),
      ).getByRole('button', { name: /^skipped warm-up$/i }),
    );
    await user.click(
      within(
        within(epEditor).getByRole('group', { name: /^functional impact$/i }),
      ).getByRole('button', { name: /^hard to climb bus steps$/i }),
    );
    await user.click(
      within(
        within(epEditor).getByRole('group', {
          name: /helpful dietary factors/i,
        }),
      ).getByRole('button', { name: /^warm broth$/i }),
    );
    await user.click(
      within(
        within(epEditor).getByRole('group', {
          name: /caution dietary factors/i,
        }),
      ).getByRole('button', { name: /^excessive caffeine$/i }),
    );
    await user.click(within(epEditor).getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Remove all 7 custom options in Settings
    await openTab(user, /settings & data/i);
    for (const entry of additions) {
      await user.click(
        screen.getByRole('button', {
          name: `Remove ${entry.value} from ${entry.label}`,
        }),
      );
      await waitFor(() => {
        expect(
          screen.queryByRole('button', {
            name: `Remove ${entry.value} from ${entry.label}`,
          }),
        ).not.toBeInTheDocument();
      });
    }

    // Reload app and verify removed options are gone from fresh editor while historical Episode is intact
    unmount();
    const reloadedStore = createLocalStore({ dbName, clock });
    activeStores.push(reloadedStore);

    render(
      <App
        store={reloadedStore}
        clock={clock}
        requestPersistence={vi.fn().mockResolvedValue('granted')}
      />,
    );

    await user.click(
      await screen.findByRole('button', { name: /^detailed episode$/i }),
    );
    const freshEditor = await screen.findByRole('dialog', {
      name: /new episode/i,
    });
    expect(
      within(
        within(freshEditor).getByRole('group', { name: /^body regions$/i }),
      ).queryByRole('button', { name: /^neck$/i }),
    ).not.toBeInTheDocument();
    await user.click(
      within(freshEditor).getByRole('button', { name: /^cancel$/i }),
    );

    const [savedEpisode] = await reloadedStore.listEpisodes();
    expect(savedEpisode).toMatchObject({
      bodyRegions: [{ region: 'Neck' }],
      environment: { place: 'Library', exposures: ['Humid Air'] },
      triggers: ['Skipped Warm-up'],
      functionalImpacts: ['Hard to Climb Bus Steps'],
      dietaryFactors: [
        { label: 'Warm Broth', valence: 'helpful' },
        { label: 'Excessive Caffeine', valence: 'caution' },
      ],
    });

    await openTab(user, /timeline/i);
    const card = await screen.findByRole('listitem');
    await user.click(within(card).getByRole('button', { name: /^neck$/i }));
    const reopened = await screen.findByRole('dialog', { name: /edit episode/i });
    expect(
      within(
        within(reopened).getByRole('group', { name: /^body regions$/i }),
      ).getByRole('button', { name: /^neck$/i }),
    ).toHaveAttribute('aria-pressed', 'true');
  }, 20000);

  it('surfaces inline error alerts when saving a Preset or updating vocabulary fails', async () => {
    const clock = createFakeClock('2026-11-14T18:00:00');
    const { store } = createTestStore(clock);
    const user = userEvent.setup();

    vi.spyOn(store, 'createPreset').mockRejectedValueOnce(
      new Error('QuotaExceededError: disk full'),
    );
    vi.spyOn(store, 'updateVocabulary').mockRejectedValueOnce(
      new Error('IndexedDB write failed'),
    );

    render(
      <App
        store={store}
        clock={clock}
        requestPersistence={vi.fn().mockResolvedValue('granted')}
      />,
    );

    await screen.findByRole('button', { name: /weakened legs/i });
    await openTab(user, /settings & data/i);

    await user.click(
      await screen.findByRole('button', { name: /new preset/i }),
    );
    const editor = await screen.findByRole('dialog', { name: /new preset/i });
    await user.type(
      within(editor).getByLabelText(/preset label/i),
      'My Flare Preset',
    );
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));

    const presetAlert = await within(editor).findByRole('alert');
    expect(presetAlert).toHaveTextContent(/could not save preset/i);
    expect(presetAlert).toHaveTextContent(/disk full/i);
    expect(within(editor).getByLabelText(/preset label/i)).toHaveValue(
      'My Flare Preset',
    );

    // Clear label -> trigger validation -> ensure validation clears on typing
    const labelInput = within(editor).getByLabelText(/preset label/i);
    await user.clear(labelInput);
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    expect(await within(editor).findByRole('alert')).toHaveTextContent(
      /enter a label/i,
    );
    await user.type(labelInput, 'My Flare Preset');
    expect(within(editor).getByRole('alert')).not.toHaveTextContent(
      /enter a label/i,
    );

    await user.click(within(editor).getByRole('button', { name: /^cancel$/i }));
    await user.click(
      within(
        await screen.findByRole('dialog', {
          name: /discard unsaved preset changes\?/i,
        }),
      ).getByRole('button', { name: /discard changes/i }),
    );

    const triggerInput = screen.getByLabelText('Add Triggers option');
    await user.type(triggerInput, 'Barometric Drop');
    await user.click(
      within(triggerInput.closest('form')!).getByRole('button', {
        name: /^add$/i,
      }),
    );

    const banner = await screen.findByRole('alert');
    expect(banner).toHaveTextContent(/could not save vocabulary settings/i);
    expect(banner).toHaveTextContent(/indexeddb write failed/i);
    expect(triggerInput).toHaveValue('Barometric Drop');
  });
});

import {
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { createLocalStore, type LocalStore } from './store/localStore';
import { createFakeClock } from './test/fakeClock';

let activeStores: LocalStore[] = [];

function createTestStore(clock = createFakeClock('2026-11-12T10:15:00')) {
  const dbName = `test-db-${crypto.randomUUID()}`;
  const store = createLocalStore({ dbName, clock });
  activeStores.push(store);
  return { store, clock, dbName };
}

afterEach(async () => {
  await Promise.all(activeStores.map((store) => store.destroy()));
  activeStores = [];
});

async function openTimeline(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    within(screen.getByRole('navigation', { name: /primary/i })).getByRole(
      'button',
      { name: /timeline/i },
    ),
  );
}

describe('Episode enrichment editor, Timeline Needs details filter & delete protection', () => {
  it('filters Draft Episodes under Needs details, clears isDraft via Mark reviewed or Save, and persists across reload', async () => {
    const clock = createFakeClock('2026-11-12T08:00:00');
    const { store, dbName } = createTestStore(clock);
    const user = userEvent.setup();

    const { unmount } = render(
      <App
        store={store}
        clock={clock}
        requestPersistence={vi.fn().mockResolvedValue('granted')}
      />,
    );

    await user.click(
      await screen.findByRole('button', { name: /weakened legs/i }),
    );
    await waitFor(async () => {
      expect(await store.listEpisodes()).toHaveLength(1);
    });

    clock.setNow('2026-11-12T11:00:00');
    await user.click(
      screen.getByRole('button', { name: /hand \/ grip stiffness/i }),
    );
    await waitFor(async () => {
      expect(await store.listEpisodes()).toHaveLength(2);
    });

    await openTimeline(user);

    const filterGroup = await screen.findByRole('group', {
      name: /timeline filter/i,
    });
    expect(
      within(filterGroup).getByRole('button', { name: /all \(2\)/i }),
    ).toBeInTheDocument();
    expect(
      within(filterGroup).getByRole('button', { name: /needs details \(2\)/i }),
    ).toBeInTheDocument();

    await user.click(
      within(filterGroup).getByRole('button', { name: /needs details \(2\)/i }),
    );
    let items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);

    // One-tap "Mark reviewed" on the first Draft (Hand / Grip Stiffness) also clears active Undo toast
    const notifications = screen.getByRole('region', {
      name: /notifications/i,
    });
    expect(
      within(notifications).getByRole('button', { name: /undo/i }),
    ).toBeInTheDocument();
    await user.click(
      within(items[0]).getByRole('button', { name: /mark reviewed/i }),
    );
    await waitFor(() => {
      expect(screen.getAllByRole('listitem')).toHaveLength(1);
    });
    expect(
      within(notifications).queryByRole('button', { name: /undo/i }),
    ).not.toBeInTheDocument();
    expect(
      within(filterGroup).getByRole('button', { name: /needs details \(1\)/i }),
    ).toBeInTheDocument();

    // Open remaining Draft (Weakened Legs) and save edits to clear isDraft and promote title
    items = screen.getAllByRole('listitem');
    await user.click(
      within(items[0]).getByRole('button', { name: /weakened legs/i }),
    );
    const editor = await screen.findByRole('dialog', { name: /edit episode/i });

    const bodyRegionsGroup = within(editor).getByRole('group', {
      name: /body regions/i,
    });
    await user.click(
      within(bodyRegionsGroup).getByRole('button', { name: /^arms$/i }),
    );
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));

    expect(
      await screen.findByText(/all caught up — no draft episodes need details/i),
    ).toBeInTheDocument();
    expect(
      within(filterGroup).getByRole('button', { name: /needs details \(0\)/i }),
    ).toBeInTheDocument();

    // Switch back to All and confirm promoted title + Preset subtitle
    await user.click(
      within(filterGroup).getByRole('button', { name: /all \(2\)/i }),
    );
    items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByRole('heading', { name: /^hands$/i })).toBeInTheDocument();
    expect(
      within(items[0]).getByText(/preset: hand \/ grip stiffness/i),
    ).toBeInTheDocument();
    expect(
      within(items[1]).getByRole('heading', { name: /^legs, arms$/i }),
    ).toBeInTheDocument();
    expect(
      within(items[1]).getByText(/preset: weakened legs/i),
    ).toBeInTheDocument();

    // Verify persistence across reload
    unmount();
    const reloadedStore = createLocalStore({ dbName, clock });
    activeStores.push(reloadedStore);
    const persisted = await reloadedStore.listEpisodes();
    expect(persisted.every((ep) => !ep.isDraft)).toBe(true);
    expect(persisted[1].bodyRegions.map((r) => r.region)).toEqual([
      'Legs',
      'Arms',
    ]);
  });

  it('creates and reloads a full detailed Episode with laterality, custom region, two-part Environments, Dietary Factors, Recovery, and private notes', async () => {
    const clock = createFakeClock('2026-11-12T15:45:00');
    const { store, dbName } = createTestStore(clock);
    const user = userEvent.setup();

    const { unmount } = render(
      <App
        store={store}
        clock={clock}
        requestPersistence={vi.fn().mockResolvedValue('granted')}
      />,
    );

    await user.click(
      await screen.findByRole('button', { name: /^detailed episode$/i }),
    );
    const editor = await screen.findByRole('dialog', { name: /new episode/i });

    // Defaults: current clock date & time, Moderate, New
    expect(within(editor).getByLabelText(/^date$/i)).toHaveValue('2026-11-12');
    expect(within(editor).getByLabelText(/^time$/i)).toHaveValue('15:45');
    expect(
      within(
        within(editor).getByRole('group', { name: /^severity$/i }),
      ).getByRole('button', { name: /^moderate$/i }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      within(
        within(editor).getByRole('group', { name: /^progression$/i }),
      ).getByRole('button', { name: /^new$/i }),
    ).toHaveAttribute('aria-pressed', 'true');

    // Change Severity & Progression independently
    await user.click(
      within(
        within(editor).getByRole('group', { name: /^severity$/i }),
      ).getByRole('button', { name: /^slight$/i }),
    );
    await user.click(
      within(
        within(editor).getByRole('group', { name: /^progression$/i }),
      ).getByRole('button', { name: /^worsened$/i }),
    );

    // Multi-select Body Regions + inline custom region + laterality + symptom note
    const regionsGroup = within(editor).getByRole('group', {
      name: /^body regions$/i,
    });
    await user.click(
      within(regionsGroup).getByRole('button', { name: /^legs$/i }),
    );
    await user.click(
      within(regionsGroup).getByRole('button', { name: /^eyelids$/i }),
    );
    await user.type(
      within(editor).getByLabelText(/other body region/i),
      'Neck',
    );
    await user.click(within(editor).getByRole('button', { name: /^add$/i }));

    await user.click(
      within(
        within(editor).getByRole('group', { name: /^legs side$/i }),
      ).getByRole('button', { name: /^left$/i }),
    );
    await user.type(
      within(editor).getByLabelText(/legs symptom note/i),
      'Lingering heaviness',
    );
    await user.click(
      within(
        within(editor).getByRole('group', { name: /^eyelids side$/i }),
      ).getByRole('button', { name: /^both$/i }),
    );
    await user.type(
      within(editor).getByLabelText(/eyelids symptom note/i),
      'Cleared in 2 min',
    );

    // Two-part Episode Environment
    const envGroup = within(editor).getByRole('group', {
      name: /^environment$/i,
    });
    await user.click(
      within(envGroup).getByRole('button', { name: /^classroom$/i }),
    );
    await user.click(
      within(envGroup).getByRole('button', { name: /^direct a\/c$/i }),
    );
    await user.type(
      within(envGroup).getByLabelText(/exposure detail/i),
      'Front row near vent',
    );

    // Triggers (including Cold Liquids)
    const triggersGroup = within(editor).getByRole('group', {
      name: /^triggers$/i,
    });
    await user.click(
      within(triggersGroup).getByRole('button', { name: /^cold liquids$/i }),
    );
    await user.click(
      within(triggersGroup).getByRole('button', { name: /^exertion$/i }),
    );

    // Functional Impact + notes
    const impactGroup = within(editor).getByRole('group', {
      name: /^functional impact$/i,
    });
    await user.click(
      within(impactGroup).getByRole('button', { name: /^slow walking$/i }),
    );
    await user.type(
      within(editor).getByLabelText(/functional impact notes/i),
      'Needed handrail on stairs',
    );

    // Dietary Factors split into Helpful vs Caution (also selecting Cold Liquids in Caution)
    const helpfulGroup = within(editor).getByRole('group', {
      name: /helpful dietary factors/i,
    });
    await user.click(
      within(helpfulGroup).getByRole('button', { name: /^selenium-rich$/i }),
    );
    const cautionGroup = within(editor).getByRole('group', {
      name: /caution dietary factors/i,
    });
    await user.click(
      within(cautionGroup).getByRole('button', { name: /^high carbs$/i }),
    );
    await user.click(
      within(cautionGroup).getByRole('button', { name: /^cold liquids$/i }),
    );
    await user.type(
      within(editor).getByLabelText(/dietary notes/i),
      'Large pasta lunch with iced water',
    );

    // Recovery starts unselected; Recovery Environment hidden until level selected
    expect(
      within(editor).queryByRole('group', { name: /recovery environment/i }),
    ).not.toBeInTheDocument();

    const recoveryGroup = within(editor).getByRole('group', {
      name: /^recovery$/i,
    });
    await user.click(
      within(recoveryGroup).getByRole('button', { name: /^major$/i }),
    );
    const recoveryEnvGroup = await within(editor).findByRole('group', {
      name: /recovery environment/i,
    });
    await user.click(
      within(recoveryEnvGroup).getByRole('button', { name: /^home$/i }),
    );
    await user.click(
      within(recoveryEnvGroup).getByRole('button', { name: /^warm \/ no a\/c$/i }),
    );
    await user.type(
      within(recoveryEnvGroup).getByLabelText(/exposure detail/i),
      'Rested under blanket',
    );
    await user.type(
      within(editor).getByLabelText(/recovery notes/i),
      'Improved after 45 minutes',
    );

    // Private notes
    await user.type(
      within(editor).getByLabelText(/private notes/i),
      'Felt anxious during exam review',
    );

    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Reload from IndexedDB and verify Timeline summary hides long notes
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
    await screen.findByRole('button', { name: /weakened legs/i });
    await openTimeline(user);

    const card = await screen.findByRole('listitem');
    expect(
      within(card).getByRole('heading', { name: /legs \(left\), eyelids \(both\), neck/i }),
    ).toBeInTheDocument();
    expect(within(card).getByText('Slight')).toBeInTheDocument();
    expect(within(card).getByText('Worsened')).toBeInTheDocument();
    expect(
      within(card).getByText(/classroom — direct a\/c \(front row near vent\)/i),
    ).toBeInTheDocument();
    expect(within(card).getByText(/cold liquids, exertion/i)).toBeInTheDocument();
    expect(within(card).getByText(/helpful: selenium-rich/i)).toBeInTheDocument();
    expect(within(card).getByText(/caution: high carbs/i)).toBeInTheDocument();
    expect(within(card).getByText(/caution: cold liquids/i)).toBeInTheDocument();
    expect(
      within(card).getByText(/major — home — warm \/ no a\/c \(rested under blanket\)/i),
    ).toBeInTheDocument();

    // Long notes stay inside editor, not rendered on Timeline card
    expect(card).not.toHaveTextContent(/felt anxious during exam review/i);
    expect(card).not.toHaveTextContent(/large pasta lunch/i);
    expect(card).not.toHaveTextContent(/needed handrail on stairs/i);
    expect(card).not.toHaveTextContent(/improved after 45 minutes/i);

    // Verify full persisted object in IndexedDB
    const [saved] = await reloadedStore.listEpisodes();
    expect(saved).toMatchObject({
      isDraft: false,
      date: '2026-11-12',
      timeMode: 'exact',
      startTime: '15:45',
      severity: 'slight',
      progression: 'worsened',
      bodyRegions: [
        { region: 'Legs', side: 'left', symptomNote: 'Lingering heaviness' },
        { region: 'Eyelids', side: 'both', symptomNote: 'Cleared in 2 min' },
        { region: 'Neck' },
      ],
      environment: {
        place: 'Classroom',
        exposures: ['Direct A/C'],
        detail: 'Front row near vent',
      },
      triggers: ['Cold Liquids', 'Exertion'],
      functionalImpacts: ['Slow Walking'],
      functionalNotes: 'Needed handrail on stairs',
      dietaryFactors: [
        { label: 'Selenium-rich', valence: 'helpful' },
        { label: 'High Carbs', valence: 'caution' },
        { label: 'Cold Liquids', valence: 'caution' },
      ],
      foodNotes: 'Large pasta lunch with iced water',
      recovery: {
        level: 'major',
        environment: {
          place: 'Home',
          exposures: ['Warm / No A/C'],
          detail: 'Rested under blanket',
        },
        notes: 'Improved after 45 minutes',
      },
      notes: 'Felt anxious during exam review',
    });

    // Clearing Recovery level and Environment clears stale values in IndexedDB
    await user.click(
      within(card).getByRole('button', {
        name: /legs \(left\), eyelids \(both\), neck/i,
      }),
    );
    const reopened = await screen.findByRole('dialog', { name: /edit episode/i });
    await user.click(
      within(
        within(reopened).getByRole('group', { name: /^recovery$/i }),
      ).getByRole('button', { name: /^major$/i }),
    );
    await user.click(within(reopened).getByRole('button', { name: /^save$/i }));
    await waitFor(async () => {
      const [updated] = await reloadedStore.listEpisodes();
      expect(updated.recovery).toBeUndefined();
    });
  }, 15000);

  it('supports backdating, overnight time Ranges, Approximate labels, and sorts Timeline chronologically', async () => {
    const clock = createFakeClock('2026-11-12T12:00:00');
    const { store } = createTestStore(clock);
    const user = userEvent.setup();

    await store.initialize();
    await store.createEpisode({
      date: '2026-11-10',
      timeMode: 'approximate',
      approximateTime: 'early_morning',
      severity: 'slight',
      progression: 'new',
      bodyRegions: [{ region: 'Hands' }],
      triggers: [],
      functionalImpacts: [],
      dietaryFactors: [],
    });
    await store.createEpisode({
      date: '2026-11-10',
      timeMode: 'approximate',
      approximateTime: 'all_day',
      severity: 'moderate',
      progression: 'carry_over',
      bodyRegions: [{ region: 'Whole Body' }],
      triggers: [],
      functionalImpacts: [],
      dietaryFactors: [],
    });
    await store.createEpisode({
      date: '2026-11-10',
      timeMode: 'approximate',
      approximateTime: 'afternoon',
      severity: 'slight',
      progression: 'improving',
      bodyRegions: [{ region: 'Cheeks' }],
      triggers: [],
      functionalImpacts: [],
      dietaryFactors: [],
    });
    await store.createEpisode({
      date: '2026-11-10',
      timeMode: 'exact',
      startTime: '15:30',
      severity: 'moderate',
      progression: 'new',
      bodyRegions: [{ region: 'Legs' }],
      triggers: [],
      functionalImpacts: [],
      dietaryFactors: [],
    });
    await store.createEpisode({
      date: '2026-11-10',
      timeMode: 'approximate',
      approximateTime: 'evening',
      severity: 'severe',
      progression: 'worsened',
      bodyRegions: [{ region: 'Arms' }],
      triggers: [],
      functionalImpacts: [],
      dietaryFactors: [],
    });

    render(
      <App
        store={store}
        clock={clock}
        requestPersistence={vi.fn().mockResolvedValue('granted')}
      />,
    );

    // Create a backdated overnight range via the editor UI on 2026-11-10 (23:30–01:30)
    await user.click(
      await screen.findByRole('button', { name: /^detailed episode$/i }),
    );
    const editor = await screen.findByRole('dialog', { name: /new episode/i });
    const dateInput = within(editor).getByLabelText(/^date$/i);
    await user.clear(dateInput);
    await user.type(dateInput, '2026-11-10');
    await user.click(
      within(
        within(editor).getByRole('group', { name: /time mode/i }),
      ).getByRole('button', { name: /^range$/i }),
    );
    const startInput = within(editor).getByLabelText(/start time/i);
    const endInput = within(editor).getByLabelText(/end time/i);
    await user.clear(startInput);
    await user.type(startInput, '23:30');
    await user.clear(endInput);
    await user.type(endInput, '01:30');

    expect(
      within(editor).getByText(/ends next day/i),
    ).toBeInTheDocument();

    await user.click(
      within(
        within(editor).getByRole('group', { name: /^body regions$/i }),
      ).getByRole('button', { name: /^toes$/i }),
    );
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Create a newer date Episode with Approximate Morning through the UI
    await user.click(
      within(screen.getByRole('navigation', { name: /primary/i })).getByRole(
        'button',
        { name: /home/i },
      ),
    );
    await user.click(
      await screen.findByRole('button', { name: /^detailed episode$/i }),
    );
    const secondEditor = await screen.findByRole('dialog', {
      name: /new episode/i,
    });
    const secondDateInput = within(secondEditor).getByLabelText(/^date$/i);
    await user.clear(secondDateInput);
    await user.type(secondDateInput, '2026-11-11');
    await user.click(
      within(
        within(secondEditor).getByRole('group', { name: /time mode/i }),
      ).getByRole('button', { name: /^approximate$/i }),
    );
    await user.click(
      within(
        within(secondEditor).getByRole('group', {
          name: /approximate time of day/i,
        }),
      ).getByRole('button', { name: /^morning$/i }),
    );
    await user.click(
      within(
        within(secondEditor).getByRole('group', { name: /^severity$/i }),
      ).getByRole('button', { name: /^unafflicted$/i }),
    );
    await user.click(
      within(
        within(secondEditor).getByRole('group', { name: /^progression$/i }),
      ).getByRole('button', { name: /^unafflicted$/i }),
    );
    await user.click(
      within(secondEditor).getByRole('button', { name: /^save$/i }),
    );
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    const sorted = await store.listEpisodes();
    expect(
      sorted.map((ep) => `${ep.date}:${ep.timeMode}:${ep.startTime ?? ep.approximateTime}`),
    ).toEqual([
      '2026-11-11:approximate:morning',
      '2026-11-10:approximate:all_day',
      '2026-11-10:range:23:30',
      '2026-11-10:approximate:evening',
      '2026-11-10:exact:15:30',
      '2026-11-10:approximate:afternoon',
      '2026-11-10:approximate:early_morning',
    ]);

    await openTimeline(user);
    const items = await screen.findAllByRole('listitem');
    expect(items).toHaveLength(7);
    expect(within(items[0]).getByRole('heading', { name: /unafflicted check-in/i })).toBeInTheDocument();
    expect(within(items[0]).getByText(/severity:/i)).toBeInTheDocument();
    expect(within(items[0]).getByText(/progression:/i)).toBeInTheDocument();
    expect(within(items[0]).getByText(/morning/i)).toBeInTheDocument();
    expect(within(items[1]).getByText(/all day/i)).toBeInTheDocument();
    expect(within(items[2]).getByText(/23:30–01:30 \(next day\)/i)).toBeInTheDocument();
    expect(within(items[3]).getByText(/evening/i)).toBeInTheDocument();
    expect(within(items[4]).getByText(/15:30/i)).toBeInTheDocument();
    expect(within(items[5]).getByText(/afternoon/i)).toBeInTheDocument();
    expect(within(items[6]).getByText(/early morning/i)).toBeInTheDocument();
  });

  it('protects unsaved edits on Cancel/Escape, requires confirmation before Delete, and keeps editor open on write error', async () => {
    const clock = createFakeClock('2026-11-12T10:00:00');
    const { store } = createTestStore(clock);
    const user = userEvent.setup();

    const failOnce = vi
      .spyOn(store, 'updateEpisode')
      .mockRejectedValueOnce(new Error('QuotaExceededError: storage full'));

    render(
      <App
        store={store}
        clock={clock}
        requestPersistence={vi.fn().mockResolvedValue('granted')}
      />,
    );

    // Capture a Draft so Undo toast is active too
    await user.click(
      await screen.findByRole('button', { name: /weakened legs/i }),
    );
    await waitFor(async () => {
      expect(await store.listEpisodes()).toHaveLength(1);
    });

    await openTimeline(user);
    const card = await screen.findByRole('listitem');

    // Clean editor closes immediately on Cancel with no confirmation prompt
    await user.click(within(card).getByRole('button', { name: /weakened legs/i }));
    let editor = await screen.findByRole('dialog', { name: /edit episode/i });
    await user.click(within(editor).getByRole('button', { name: /^cancel$/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Dirty editor prompts on Escape; "Keep editing" preserves edits
    await user.click(within(card).getByRole('button', { name: /weakened legs/i }));
    editor = await screen.findByRole('dialog', { name: /edit episode/i });
    await user.type(
      within(editor).getByLabelText(/private notes/i),
      'Uncommitted note',
    );
    await user.keyboard('{Escape}');

    let confirmDialog = await screen.findByRole('dialog', {
      name: /discard unsaved changes\?/i,
    });
    expect(
      within(confirmDialog).getByRole('button', { name: /keep editing/i }),
    ).toHaveFocus();
    await user.click(
      within(confirmDialog).getByRole('button', { name: /keep editing/i }),
    );
    expect(
      within(editor).getByLabelText(/private notes/i),
    ).toHaveValue('Uncommitted note');

    // Write failure keeps editor open with inline error and preserves input
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    const alert = await within(editor).findByRole('alert');
    expect(alert).toHaveTextContent(/could not save episode/i);
    expect(alert).toHaveTextContent(/storage full/i);
    expect(
      within(editor).getByLabelText(/private notes/i),
    ).toHaveValue('Uncommitted note');
    failOnce.mockRestore();

    // Dirty Cancel -> Discard changes closes without writing
    await user.click(within(editor).getByRole('button', { name: /^cancel$/i }));
    confirmDialog = await screen.findByRole('dialog', {
      name: /discard unsaved changes\?/i,
    });
    await user.click(
      within(confirmDialog).getByRole('button', { name: /discard changes/i }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect((await store.listEpisodes())[0].notes).toBeUndefined();

    // Typing into the un-added custom region input counts as dirty and prompts before discarding
    await user.click(within(card).getByRole('button', { name: /weakened legs/i }));
    editor = await screen.findByRole('dialog', { name: /edit episode/i });
    await user.type(
      within(editor).getByLabelText(/other body region/i),
      'Jaw',
    );
    await user.click(within(editor).getByRole('button', { name: /^cancel$/i }));
    confirmDialog = await screen.findByRole('dialog', {
      name: /discard unsaved changes\?/i,
    });
    await user.click(
      within(confirmDialog).getByRole('button', { name: /discard changes/i }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Delete requires explicit confirmation; Cancel keeps Episode
    await user.click(within(card).getByRole('button', { name: /weakened legs/i }));
    editor = await screen.findByRole('dialog', { name: /edit episode/i });
    await user.click(
      within(editor).getByRole('button', { name: /delete episode/i }),
    );
    let deleteDialog = await screen.findByRole('dialog', {
      name: /delete this episode permanently\?/i,
    });
    expect(
      within(deleteDialog).getByRole('button', { name: /^cancel$/i }),
    ).toHaveFocus();
    await user.click(
      within(deleteDialog).getByRole('button', { name: /^cancel$/i }),
    );
    expect(await store.listEpisodes()).toHaveLength(1);

    // Confirming Delete removes Episode and clears matching Undo toast
    await user.click(
      within(editor).getByRole('button', { name: /delete episode/i }),
    );
    deleteDialog = await screen.findByRole('dialog', {
      name: /delete this episode permanently\?/i,
    });
    await user.click(
      within(deleteDialog).getByRole('button', { name: /^delete episode$/i }),
    );

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(await store.listEpisodes()).toHaveLength(0);
    expect(
      screen.getByText(/no episodes recorded yet/i),
    ).toBeInTheDocument();
    const notifications = screen.getByRole('region', {
      name: /notifications/i,
    });
    expect(
      within(notifications).queryByRole('button', { name: /undo/i }),
    ).not.toBeInTheDocument();
  });
});

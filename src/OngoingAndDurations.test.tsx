import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { createLocalStore, type LocalStore } from './store/localStore';
import { createFakeClock } from './test/fakeClock';

let activeStores: LocalStore[] = [];

function createTestStore(clock = createFakeClock('2026-11-15T09:00:00')) {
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

describe('Multi-timescale durations, Ongoing flare banner & overlapping Episodes (#7)', () => {
  it('supports milestone duration chips, custom milestone text, creating and editing Ongoing Episodes, end-date validation, and reload persistence', async () => {
    const clock = createFakeClock('2026-11-15T09:30:00');
    const { store, dbName } = createTestStore(clock);
    const user = userEvent.setup();

    const { unmount } = render(
      <App
        store={store}
        clock={clock}
        requestPersistence={vi.fn().mockResolvedValue('granted')}
      />,
    );

    // 1. Create a milestone Episode using a built-in chip ("Until sleep")
    await user.click(
      await screen.findByRole('button', { name: /^detailed episode$/i }),
    );
    let editor = await screen.findByRole('dialog', { name: /new episode/i });

    await user.click(
      within(
        within(editor).getByRole('group', { name: /^body regions$/i }),
      ).getByRole('button', { name: /^hands$/i }),
    );
    await user.click(
      within(editor).getByRole('button', { name: /^until sleep$/i }),
    );
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // 2. Create a milestone Episode with custom milestone text ("Until seated warmly")
    clock.setNow('2026-11-15T10:00:00');
    await user.click(
      await screen.findByRole('button', { name: /^detailed episode$/i }),
    );
    editor = await screen.findByRole('dialog', { name: /new episode/i });
    await user.click(
      within(
        within(editor).getByRole('group', { name: /^body regions$/i }),
      ).getByRole('button', { name: /^toes$/i }),
    );
    await user.type(
      within(editor).getByLabelText(/custom duration milestone/i),
      'Until seated warmly',
    );
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // 3. Create an Ongoing Episode and verify End date validation before saving as Still Ongoing
    clock.setNow('2026-11-15T11:00:00');
    await user.click(
      await screen.findByRole('button', { name: /^detailed episode$/i }),
    );
    editor = await screen.findByRole('dialog', { name: /new episode/i });
    await user.click(
      within(
        within(editor).getByRole('group', { name: /^body regions$/i }),
      ).getByRole('button', { name: /^arms$/i }),
    );
    const durationGroup = within(editor).getByRole('group', {
      name: /^duration$/i,
    });
    await user.click(
      within(durationGroup).getByRole('button', { name: /^ongoing$/i }),
    );

    const statusGroup = within(editor).getByRole('group', {
      name: /ongoing status/i,
    });
    await user.click(
      within(statusGroup).getByRole('button', { name: /^ended$/i }),
    );
    const endDateInput = within(editor).getByLabelText(/^end date$/i);
    await user.clear(endDateInput);
    await user.type(endDateInput, '2026-11-14');
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    expect(await within(editor).findByRole('alert')).toHaveTextContent(
      /end date cannot be earlier/i,
    );
    expect(endDateInput).toHaveAttribute('aria-invalid', 'true');

    // Switch back to Still Ongoing and save
    await user.click(
      within(statusGroup).getByRole('button', { name: /still ongoing/i }),
    );
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // 4. Capture starter Draft ("Weakened Legs") and edit it to Ongoing
    clock.setNow('2026-11-15T12:00:00');
    await user.click(screen.getByRole('button', { name: /weakened legs/i }));
    await waitFor(async () => {
      expect(await store.listEpisodes()).toHaveLength(4);
    });

    await openTab(user, /timeline/i);
    const cards = await screen.findAllByRole('listitem');
    await user.click(
      within(cards[0]).getByRole('button', { name: /weakened legs/i }),
    );
    editor = await screen.findByRole('dialog', { name: /edit episode/i });
    await user.click(
      within(
        within(editor).getByRole('group', { name: /^duration$/i }),
      ).getByRole('button', { name: /^ongoing$/i }),
    );
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // 5. Verify Timeline displays durations cleanly and persists across reload
    unmount();
    const reloadedStore = createLocalStore({ dbName, clock });
    activeStores.push(reloadedStore);

    const persisted = await reloadedStore.listEpisodes();
    expect(persisted).toHaveLength(4);
    expect(persisted[0]).toMatchObject({
      isDraft: false,
      presetLabel: 'Weakened Legs',
      durationMode: 'ongoing',
      isOngoing: true,
    });
    expect('durationLabel' in persisted[0]).toBe(false);
    expect('endedAt' in persisted[0]).toBe(false);

    expect(persisted[1]).toMatchObject({
      durationMode: 'ongoing',
      isOngoing: true,
      bodyRegions: [{ region: 'Arms' }],
    });
    expect(persisted[2]).toMatchObject({
      durationMode: 'milestone',
      isOngoing: false,
      durationLabel: 'Until seated warmly',
    });
    expect(persisted[3]).toMatchObject({
      durationMode: 'milestone',
      isOngoing: false,
      durationLabel: 'Until sleep',
    });
  }, 20000);

  it('surfaces active Ongoing flares in the Home banner and handles Worsened, Ended, Recovered, undo toast clearing, and write errors', async () => {
    const clock = createFakeClock('2026-11-15T15:30:00');
    const { store } = createTestStore(clock);
    const user = userEvent.setup();

    await store.initialize();
    const ongoingPreset = await store.createPreset({
      label: 'All-Day Flare',
      defaultSeverity: 'moderate',
      defaultProgression: 'new',
      defaultDurationMode: 'ongoing',
      defaultBodyRegions: [{ region: 'Legs' }],
      defaultTriggers: [],
    });

    render(
      <App
        store={store}
        clock={clock}
        requestPersistence={vi.fn().mockResolvedValue('granted')}
      />,
    );

    // Tap Ongoing Preset to create an active Ongoing Draft flare (and Undo toast)
    const ongoingPresetButton = await screen.findByRole('button', {
      name: /all-day flare/i,
    });
    expect(ongoingPresetButton).toHaveTextContent(/ongoing/i);
    await user.click(ongoingPresetButton);

    const banner = await screen.findByRole('region', {
      name: /active ongoing flare/i,
    });
    expect(banner).toHaveTextContent(/2026-11-15/);
    expect(banner).toHaveTextContent(/15:30/);
    expect(banner).toHaveTextContent(/legs/i);
    expect(within(banner).getByText('Moderate')).toBeInTheDocument();

    // One-tap Worsened keeps flare open, sets progression to worsened, keeps severity moderate
    await user.click(
      within(banner).getByRole('button', { name: /^worsened/i }),
    );
    await waitFor(async () => {
      const [ep] = await store.listEpisodes();
      expect(ep.progression).toBe('worsened');
    });
    expect(
      screen.getByRole('region', { name: /active ongoing flare/i }),
    ).toBeInTheDocument();
    expect((await store.listEpisodes())[0]).toMatchObject({
      isOngoing: true,
      severity: 'moderate',
      progression: 'worsened',
    });

    // Write failure surfaces StorageErrorBanner and keeps flare active
    const failOnce = vi
      .spyOn(store, 'applyOngoingEpisodeAction')
      .mockRejectedValueOnce(new Error('QuotaExceededError: disk full'));
    await user.click(within(banner).getByRole('button', { name: /^ended/i }));
    const errorAlert = await screen.findByRole('alert');
    expect(errorAlert).toHaveTextContent(/disk full/i);
    expect(
      screen.getByRole('region', { name: /active ongoing flare/i }),
    ).toBeInTheDocument();
    failOnce.mockRestore();

    // One-tap Recovered on the active Ongoing Draft clears Undo toast, ends flare, sets recovery.level = 'full'
    clock.setNow('2026-11-17T08:15:00');
    await user.click(
      within(banner).getByRole('button', { name: /^recovered/i }),
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('region', { name: /active ongoing flare/i }),
      ).not.toBeInTheDocument();
    });
    const notifications = screen.getByRole('region', {
      name: /notifications/i,
    });
    expect(
      within(notifications).queryByRole('button', { name: /undo/i }),
    ).not.toBeInTheDocument();

    const [recovered] = await store.listEpisodes();
    expect(recovered).toMatchObject({
      durationMode: 'ongoing',
      isOngoing: false,
      endedAt: '2026-11-17T08:15',
      recovery: { level: 'full' },
      severity: 'moderate',
      progression: 'worsened',
    });

    // Start a second Ongoing flare and end it via Ended button across multiple days
    clock.setNow('2026-11-18T14:00:00');
    await user.click(screen.getByRole('button', { name: /all-day flare/i }));
    const secondBanner = await screen.findByRole('region', {
      name: /active ongoing flare/i,
    });
    clock.setNow('2026-11-20T09:30:00');
    await user.click(
      within(secondBanner).getByRole('button', { name: /^ended/i }),
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('region', { name: /active ongoing flare/i }),
      ).not.toBeInTheDocument();
    });

    const episodes = await store.listEpisodes();
    const ended = episodes.find(
      (ep) => ep.id !== recovered.id && ep.presetLabel === ongoingPreset.label,
    );
    expect(ended).toMatchObject({
      durationMode: 'ongoing',
      isOngoing: false,
      endedAt: '2026-11-20T09:30',
    });
    expect(ended?.recovery).toBeUndefined();

    // Check multi-day span shown on Timeline
    await openTab(user, /timeline/i);
    const items = await screen.findAllByRole('listitem');
    expect(items[0]).toHaveTextContent(/multi-day/i);
    expect(items[0]).toHaveTextContent(
      /2026-11-18 14:00 → 2026-11-20 09:30 \(3 days\)/i,
    );
    expect(items[1]).toHaveTextContent(
      /2026-11-15 15:30 → 2026-11-17 08:15 \(3 days\)/i,
    );
  }, 20000);

  it('allows capturing overlapping brief Preset Drafts and milestone Episodes while an Ongoing flare remains active, showing Ongoing and multi-day spans alongside brief Episodes on the Timeline', async () => {
    const clock = createFakeClock('2026-11-21T08:00:00');
    const { store } = createTestStore(clock);
    const user = userEvent.setup();

    await store.initialize();
    const activeFlare = await store.createEpisode({
      date: '2026-11-20',
      timeMode: 'exact',
      startTime: '20:00',
      durationMode: 'ongoing',
      isOngoing: true,
      severity: 'moderate',
      progression: 'carry_over',
      bodyRegions: [{ region: 'Legs' }],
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

    const banner = await screen.findByRole('region', {
      name: /active ongoing flare/i,
    });
    expect(banner).toHaveTextContent(/started 2026-11-20/i);
    expect(banner).toHaveTextContent(/day 2/i);

    // Tap brief Preset ("Eyelids / Face Stuck", default 1–5 min) while flare is active
    clock.setNow('2026-11-21T10:15:00');
    await user.click(
      screen.getByRole('button', { name: /eyelids \/ face stuck/i }),
    );
    await waitFor(async () => {
      expect(await store.listEpisodes()).toHaveLength(2);
    });

    // Create a brief detailed milestone Episode ("<1 min") while flare is active
    clock.setNow('2026-11-21T11:30:00');
    await user.click(
      screen.getByRole('button', { name: /^detailed episode$/i }),
    );
    const editor = await screen.findByRole('dialog', { name: /new episode/i });
    await user.click(
      within(
        within(editor).getByRole('group', { name: /^body regions$/i }),
      ).getByRole('button', { name: /^hands$/i }),
    );
    await user.click(
      within(editor).getByRole('button', { name: /^<1 min$/i }),
    );
    await user.click(within(editor).getByRole('button', { name: /^save$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Active Ongoing flare must remain completely untouched
    const allAfterCapture = await store.listEpisodes();
    expect(allAfterCapture).toHaveLength(3);
    expect(allAfterCapture.find((ep) => ep.id === activeFlare.id)).toEqual(
      activeFlare,
    );
    expect(
      screen.getByRole('region', { name: /active ongoing flare/i }),
    ).toBeInTheDocument();

    // Timeline distinguishes the active Ongoing flare alongside brief milestone Episodes
    await openTab(user, /timeline/i);
    let items = await screen.findAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent(/hands/i);
    expect(items[0]).toHaveTextContent(/duration:\s*<1 min/i);
    expect(items[1]).toHaveTextContent(/eyelids \/ face stuck/i);
    expect(items[1]).toHaveTextContent(/duration:\s*1–5 min/i);
    expect(items[2]).toHaveTextContent(/legs/i);
    expect(items[2]).toHaveTextContent(/ongoing/i);
    expect(items[2]).toHaveTextContent(/multi-day/i);
    expect(items[2]).toHaveTextContent(
      /duration:\s*ongoing · day 2 \(since 2026-11-20\)/i,
    );

    // End the flare on Day 3 and confirm multi-day span appears alongside brief Episodes
    clock.setNow('2026-11-22T09:00:00');
    await openTab(user, /home/i);
    const activeBanner = await screen.findByRole('region', {
      name: /active ongoing flare/i,
    });
    await user.click(
      within(activeBanner).getByRole('button', { name: /^ended/i }),
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('region', { name: /active ongoing flare/i }),
      ).not.toBeInTheDocument();
    });

    await openTab(user, /timeline/i);
    items = await screen.findAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[2]).toHaveTextContent(/multi-day/i);
    expect(items[2]).toHaveTextContent(
      /2026-11-20 20:00 → 2026-11-22 09:00 \(3 days\)/i,
    );
  }, 20000);
});

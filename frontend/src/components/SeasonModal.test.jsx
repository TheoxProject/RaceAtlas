/**
 * Component tests for SeasonModal (summary counts, filtering, status/note updates, .ics export, sign-out).
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SeasonModal } from './SeasonModal.jsx';

afterEach(cleanup);

const sampleItems = [
  {
    race_id: 'r1',
    status: 'planned',
    note: 'Reco vendredi',
    created_at: '2026-05-01T10:00:00Z',
    updated_at: '2026-05-01T10:00:00Z',
    race: {
      id: 'r1',
      name: 'GP de Thonon',
      event_name: null,
      race_date: '2026-05-16',
      start_time: '09:00',
      discipline: 'road',
      race_type: 'road_race',
      organizer: 'UC Thonon',
      status: 'scheduled',
      source_url: null,
      location: {
        commune_id: 'c1',
        insee_code: '74281',
        commune_name: 'Thonon-les-Bains',
        department: '74',
        coordinates: [6.47, 46.37],
      },
      categories: [],
    },
  },
  {
    race_id: 'r2',
    status: 'registered',
    note: null,
    created_at: '2026-05-02T10:00:00Z',
    updated_at: '2026-05-02T10:00:00Z',
    race: {
      id: 'r2',
      name: 'CLM d’Annecy',
      event_name: null,
      race_date: '2025-09-20',
      start_time: '14:00',
      discipline: 'road',
      race_type: 'time_trial',
      organizer: 'Annecy CC',
      status: 'scheduled',
      source_url: null,
      location: {
        commune_id: 'c2',
        insee_code: '74010',
        commune_name: 'Annecy',
        department: '74',
        coordinates: [6.12, 45.9],
      },
      categories: [],
    },
  },
];

describe('SeasonModal', () => {
  it('renders counts, filters by status/year, edits notes, updates status, and triggers .ics & sign-out', async () => {
    const saveRace = vi.fn().mockResolvedValue(sampleItems[0]);
    const removeRace = vi.fn().mockResolvedValue({});
    const onSignOut = vi.fn();
    const onOpenRace = vi.fn();
    const onClose = vi.fn();

    if (!URL.createObjectURL) URL.createObjectURL = vi.fn(() => 'blob:test');
    if (!URL.revokeObjectURL) URL.revokeObjectURL = vi.fn();
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    render(
      <SeasonModal
        open={true}
        onClose={onClose}
        user={{ id: 'u1', name: 'Théo Dupont', email: 'theo@club.fr' }}
        season={{
          items: sampleItems,
          total: 2,
          counts: { interested: 0, planned: 1, registered: 1, completed: 0 },
          status: 'ready',
          error: null,
          savingIds: new Set(),
          saveRace,
          removeRace,
          refreshSeason: vi.fn(),
        }}
        onSignOut={onSignOut}
        onOpenRace={onOpenRace}
      />,
    );

    expect(screen.getByText(/déclaratif/i)).toBeTruthy();
    expect(screen.getByText('GP de Thonon')).toBeTruthy();
    expect(screen.getByText('CLM d’Annecy')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Inscrit 1/i }));
    expect(screen.queryByText('GP de Thonon')).toBeNull();
    expect(screen.getByText('CLM d’Annecy')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Toutes 2/i }));
    fireEvent.change(screen.getByLabelText('Filtrer par année'), { target: { value: '2026' } });
    expect(screen.getByText('GP de Thonon')).toBeTruthy();
    expect(screen.queryByText('CLM d’Annecy')).toBeNull();

    fireEvent.click(screen.getAllByRole('button', { name: 'Terminé' })[0]);
    await waitFor(() => expect(saveRace).toHaveBeenCalledWith('r1', { status: 'completed' }));

    fireEvent.click(screen.getByRole('button', { name: 'Modifier la note' }));
    fireEvent.change(screen.getByLabelText('Note personnelle pour GP de Thonon'), {
      target: { value: 'Braquet 52x11' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(saveRace).toHaveBeenCalledWith('r1', { note: 'Braquet 52x11' }));

    fireEvent.click(screen.getByRole('button', { name: 'Exporter .ics' }));
    expect(createUrlSpy).toHaveBeenCalledTimes(1);
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Voir la fiche' }));
    expect(onClose).toHaveBeenCalled();
    expect(onOpenRace).toHaveBeenCalledWith('r1');

    fireEvent.click(screen.getByRole('button', { name: 'Déconnexion' }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it('shows cancelled/postponed alert banner, filters by search and upcoming/past, and switches to Mon compte tab', async () => {
    const cancelledItem = {
      ...sampleItems[0],
      race_id: 'r-cancel',
      race: {
        ...sampleItems[0].race,
        id: 'r-cancel',
        name: 'Critérium de Lyon',
        race_date: '2099-06-15',
        status: 'cancelled',
        location: { ...sampleItems[0].race.location, commune_name: 'Lyon' },
      },
    };
    const pastItem = {
      ...sampleItems[1],
      race_id: 'r-past',
      race: {
        ...sampleItems[1].race,
        id: 'r-past',
        name: 'Chrono d’Archamps',
        race_date: '2020-04-01',
      },
    };

    const auth = {
      listAccounts: vi.fn().mockResolvedValue({ data: [{ providerId: 'credential' }], error: null }),
    };

    render(
      <SeasonModal
        open={true}
        onClose={vi.fn()}
        user={{ id: 'u1', name: 'Théo Dupont', email: 'theo@club.fr' }}
        auth={auth}
        season={{
          items: [cancelledItem, pastItem],
          total: 2,
          counts: { interested: 0, planned: 1, registered: 1, completed: 0 },
          status: 'ready',
          error: null,
          savingIds: new Set(),
          saveRace: vi.fn(),
          removeRace: vi.fn(),
          refreshSeason: vi.fn(),
          clearAllSavedRaces: vi.fn(),
        }}
        onSignOut={vi.fn()}
        onOpenRace={vi.fn()}
      />,
    );

    expect(screen.getByRole('status').textContent).toMatch(/Critérium de Lyon \(annulée\)/);

    fireEvent.click(screen.getByRole('button', { name: 'À venir' }));
    expect(screen.getByText('Critérium de Lyon')).toBeTruthy();
    expect(screen.queryByText('Chrono d’Archamps')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Passées' }));
    expect(screen.queryByText('Critérium de Lyon')).toBeNull();
    expect(screen.getByText('Chrono d’Archamps')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Toutes' }));
    fireEvent.change(screen.getByLabelText('Rechercher dans Ma saison'), {
      target: { value: 'lyon' },
    });
    expect(screen.getByText('Critérium de Lyon')).toBeTruthy();
    expect(screen.queryByText('Chrono d’Archamps')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Mon compte' }));
    await waitFor(() => expect(screen.getByText('Profil et connexion')).toBeTruthy());
  });
});

/**
 * Component tests for RaceDrawer grouping same-day starts and rendering race detail.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RaceDrawer } from './RaceDrawer.jsx';

afterEach(cleanup);

const sampleRaces = [
  {
    id: 'r1',
    name: 'GP de Thonon — Départ Access',
    event_name: 'Grand Prix de la Ville de Thonon',
    race_date: '2026-05-16',
    start_time: '09:00',
    discipline: 'road',
    race_type: 'road_race',
    organizer: 'UC Thonon',
    status: 'scheduled',
    source_url: null,
    location: {
      commune_id: 'commune-thonon',
      insee_code: '74281',
      commune_name: 'Thonon-les-Bains',
      department: '74',
      coordinates: [6.4792, 46.3705],
    },
    categories: [{ code: 'access_1', label: 'Access 1' }],
  },
  {
    id: 'r2',
    name: 'GP de Thonon — Élite & Open',
    event_name: 'Grand Prix de la Ville de Thonon',
    race_date: '2026-05-16',
    start_time: '15:00',
    discipline: 'road',
    race_type: 'road_race',
    organizer: 'UC Thonon',
    status: 'scheduled',
    source_url: null,
    location: {
      commune_id: 'commune-thonon',
      insee_code: '74281',
      commune_name: 'Thonon-les-Bains',
      department: '74',
      coordinates: [6.4792, 46.3705],
    },
    categories: [{ code: 'elite', label: 'Élite' }],
  },
];

describe('RaceDrawer', () => {
  it('groups same-event starts with start times and displays race detail', () => {
    const onSelectRace = vi.fn();

    const { rerender } = render(
      <RaceDrawer
        open={true}
        title="Départs à Thonon-les-Bains"
        races={sampleRaces}
        unlocatedRaces={[]}
        selectedRace={null}
        onSelectRace={onSelectRace}
        onBack={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText('Grand Prix de la Ville de Thonon')).toBeTruthy();
    expect(screen.getByText('09h00')).toBeTruthy();
    expect(screen.getByText('15h00')).toBeTruthy();

    fireEvent.click(screen.getByText('GP de Thonon — Élite & Open'));
    expect(onSelectRace).toHaveBeenCalledWith('r2');

    rerender(
      <RaceDrawer
        open={true}
        title="Départs à Thonon-les-Bains"
        races={sampleRaces}
        unlocatedRaces={[]}
        selectedRace={sampleRaces[1]}
        onSelectRace={onSelectRace}
        onBack={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText('UC Thonon')).toBeTruthy();
    expect(screen.getByText('74 · Haute-Savoie')).toBeTruthy();
    expect(screen.queryByText('Consulter la fiche source ↗')).toBeNull();

    rerender(
      <RaceDrawer
        open={true}
        title="Départs à Thonon-les-Bains"
        races={sampleRaces}
        unlocatedRaces={[]}
        selectedRace={{ ...sampleRaces[1], source_url: 'javascript:alert(1)' }}
        onSelectRace={onSelectRace}
        onBack={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.queryByText('Consulter la fiche source ↗')).toBeNull();

    rerender(
      <RaceDrawer
        open={true}
        title="Départs à Thonon-les-Bains"
        races={sampleRaces}
        unlocatedRaces={[]}
        selectedRace={{ ...sampleRaces[1], source_url: 'https://example.org/race' }}
        onSelectRace={onSelectRace}
        onBack={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const link = screen.getByRole('link', { name: 'Consulter la fiche source ↗' });
    expect(link.getAttribute('href')).toBe('https://example.org/race');
  });
});

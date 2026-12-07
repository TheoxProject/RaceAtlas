/**
 * Component tests for RaceDetail My Season tracking controls.
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RaceDetail } from './RaceDetail.jsx';

afterEach(cleanup);

const sampleRace = {
  id: 'demo-thonon-access',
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
};

describe('RaceDetail', () => {
  it('adds race when unsaved, then switches status, saves note, and removes when saved', async () => {
    const onSaveRace = vi.fn().mockResolvedValue({});
    const onRemoveRace = vi.fn().mockResolvedValue({});

    const { rerender } = render(
      <RaceDetail
        race={sampleRace}
        savedEntry={null}
        onSaveRace={onSaveRace}
        onRemoveRace={onRemoveRace}
        onBack={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Ajouter à ma saison/i }));
    await waitFor(() =>
      expect(onSaveRace).toHaveBeenCalledWith('demo-thonon-access', { status: 'interested' }),
    );

    rerender(
      <RaceDetail
        race={sampleRace}
        savedEntry={{ race_id: sampleRace.id, status: 'registered', note: 'Objectif podium' }}
        onSaveRace={onSaveRace}
        onRemoveRace={onRemoveRace}
        onBack={vi.fn()}
      />,
    );

    expect(screen.getByText(/n’est pas vérifié auprès de la FFC/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Note personnelle'), {
      target: { value: 'Nouvelle note' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer la note' }));
    await waitFor(() =>
      expect(onSaveRace).toHaveBeenCalledWith('demo-thonon-access', { note: 'Nouvelle note' }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Retirer' }));
    await waitFor(() => expect(onRemoveRace).toHaveBeenCalledWith('demo-thonon-access'));
  });
});

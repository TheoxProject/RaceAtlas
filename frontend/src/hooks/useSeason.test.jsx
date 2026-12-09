/**
 * Hook tests for useSeason deferred save under React.StrictMode and concurrent initial fetch race conditions.
 */
import { StrictMode, useEffect } from 'react';
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const fetchSeasonMock = vi.fn();
const upsertSavedRaceMock = vi.fn();
const deleteSavedRaceMock = vi.fn();
const clearSeasonMock = vi.fn();

vi.mock('../api/seasonClient.js', () => ({
  fetchSeason: (...args) => fetchSeasonMock(...args),
  upsertSavedRace: (...args) => upsertSavedRaceMock(...args),
  deleteSavedRace: (...args) => deleteSavedRaceMock(...args),
  clearSeason: (...args) => clearSeasonMock(...args),
}));

const { useSeason } = await import('./useSeason.js');

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const stableGetAccessToken = async () => 'jwt.token.value';

describe('useSeason deferred pending save', () => {
  it('completes deferred save under React.StrictMode and preserves it when initial fetchSeason lands later', async () => {
    const fetchDeferred = deferred();
    fetchSeasonMock.mockImplementation(() => fetchDeferred.promise);
    upsertSavedRaceMock.mockResolvedValue({
      race_id: 'race-1',
      status: 'interested',
      note: null,
      created_at: '2026-05-01T10:00:00Z',
      updated_at: '2026-05-01T10:00:00Z',
      race: { id: 'race-1', name: 'GP de Thonon', race_date: '2026-05-16', start_time: '09:00' },
    });

    const onPendingSaveResult = vi.fn();
    let latestSeason = null;

    function Harness({ user }) {
      const season = useSeason({ user, getAccessToken: stableGetAccessToken }, { onPendingSaveResult });
      useEffect(() => {
        latestSeason = season;
      });
      return null;
    }

    const { rerender } = render(
      <StrictMode>
        <Harness user={null} />
      </StrictMode>,
    );

    latestSeason.setPendingSaveRaceId('race-1');

    rerender(
      <StrictMode>
        <Harness user={{ id: 'u1', email: 'theo@club.fr' }} />
      </StrictMode>,
    );

    await waitFor(() => expect(onPendingSaveResult).toHaveBeenCalledTimes(1));
    expect(onPendingSaveResult).toHaveBeenCalledWith(
      expect.objectContaining({ ok: true, raceId: 'race-1' }),
    );
    expect(latestSeason.savedIds.has('race-1')).toBe(true);

    // Simulate slow GET /api/v1/me/season that missed the concurrent PUT and returned empty items.
    fetchDeferred.resolve({
      contract_version: '2.0.0',
      total: 0,
      counts: { interested: 0, planned: 0, registered: 0, completed: 0 },
      items: [],
    });

    await waitFor(() => expect(latestSeason.status).toBe('ready'));
    expect(latestSeason.savedIds.has('race-1')).toBe(true);
    expect(latestSeason.total).toBe(1);
    expect(fetchSeasonMock.mock.calls.length).toBeLessThanOrEqual(2);
  });
});

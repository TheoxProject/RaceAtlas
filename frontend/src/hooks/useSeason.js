/**
 * React hook managing authenticated user's My Season saved races, optimistic state, and deferred saves.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearSeason,
  deleteSavedRace,
  fetchSeason,
  upsertSavedRace,
} from '../api/seasonClient.js';
import { SEASON_STATUSES } from '../utils/season.js';

const EMPTY_COUNTS = Object.fromEntries(SEASON_STATUSES.map(status => [status.code, 0]));
const EMPTY_LIST = [];

function sortSavedItems(items) {
  return [...items].sort((a, b) => {
    const dateA = a.race?.race_date || '';
    const dateB = b.race?.race_date || '';
    if (dateA !== dateB) return dateA.localeCompare(dateB);
    const timeA = a.race?.start_time || '99:99';
    const timeB = b.race?.start_time || '99:99';
    if (timeA !== timeB) return timeA.localeCompare(timeB);
    return a.race_id.localeCompare(b.race_id);
  });
}

function computeCounts(items) {
  const counts = { ...EMPTY_COUNTS };
  for (const item of items) {
    counts[item.status] = (counts[item.status] || 0) + 1;
  }
  return counts;
}

export function useSeason(auth, { onPendingSaveResult } = {}) {
  const { user, getAccessToken } = auth;
  const userId = user?.id || null;

  const [seasonState, setSeasonState] = useState({
    userId: null,
    status: 'idle',
    items: EMPTY_LIST,
    error: null,
  });
  const [attempt, setAttempt] = useState(0);
  const [savingMap, setSavingMap] = useState({});
  const [pendingSaveRaceId, setPendingSaveRaceId] = useState(null);
  const consumedPendingRef = useRef(null);
  const getAccessTokenRef = useRef(getAccessToken);
  const onPendingSaveResultRef = useRef(onPendingSaveResult);
  const mutationSeqRef = useRef(0);
  const recentMutationsRef = useRef({ userId: null, ops: new Map() });

  useEffect(() => {
    getAccessTokenRef.current = getAccessToken;
  }, [getAccessToken]);

  useEffect(() => {
    onPendingSaveResultRef.current = onPendingSaveResult;
  }, [onPendingSaveResult]);

  const recordMutation = useCallback((targetUserId, op) => {
    mutationSeqRef.current += 1;
    const seq = mutationSeqRef.current;
    if (recentMutationsRef.current.userId !== targetUserId) {
      recentMutationsRef.current = { userId: targetUserId, ops: new Map() };
    }
    const key = op.type === 'clear' ? '__clear__' : op.raceId;
    recentMutationsRef.current.ops.set(key, { ...op, seq });
    return seq;
  }, []);

  const runWithToken = useCallback(async action => {
    const fetchToken = getAccessTokenRef.current;
    let token = await fetchToken();
    if (!token) {
      token = await fetchToken({ forceRefresh: true });
    }
    if (!token) {
      const error = new Error('Votre session a expiré. Reconnectez-vous.');
      error.status = 401;
      throw error;
    }
    try {
      return await action(token);
    } catch (err) {
      if (err.status === 401) {
        const freshToken = await getAccessTokenRef.current({ forceRefresh: true });
        if (freshToken) {
          return action(freshToken);
        }
      }
      throw err;
    }
  }, []);

  useEffect(() => {
    if (!userId) return undefined;
    const controller = new AbortController();
    const startSeq = mutationSeqRef.current;
    runWithToken(token => fetchSeason(token, controller.signal))
      .then(payload => {
        if (controller.signal.aborted) return;
        let merged = [...(payload?.items || [])];
        const ledger = recentMutationsRef.current;
        if (ledger.userId === userId && ledger.ops.size > 0) {
          const pendingOps = [...ledger.ops.values()]
            .filter(op => op.seq > startSeq)
            .sort((a, b) => a.seq - b.seq);
          for (const op of pendingOps) {
            if (op.type === 'clear') {
              merged = [];
            } else if (op.type === 'delete') {
              merged = merged.filter(item => item.race_id !== op.raceId);
            } else if (op.type === 'upsert') {
              merged = merged.some(item => item.race_id === op.item.race_id)
                ? merged.map(item => (item.race_id === op.item.race_id ? op.item : item))
                : [...merged, op.item];
            }
          }
        }
        setSeasonState({
          userId,
          status: 'ready',
          items: sortSavedItems(merged),
          error: null,
        });
      })
      .catch(err => {
        if (err.name === 'AbortError' || controller.signal.aborted) return;
        setSeasonState({
          userId,
          status: 'error',
          items: EMPTY_LIST,
          error: err.message || 'Impossible de charger Ma saison.',
        });
      });
    return () => controller.abort();
  }, [userId, attempt, runWithToken]);

  const items = useMemo(
    () => (userId && seasonState.userId === userId ? seasonState.items : EMPTY_LIST),
    [userId, seasonState],
  );

  const status = !userId
    ? 'idle'
    : seasonState.userId === userId
      ? seasonState.status
      : 'loading';

  const error = userId && seasonState.userId === userId ? seasonState.error : null;

  const savedByRaceId = useMemo(
    () => new Map(items.map(item => [item.race_id, item])),
    [items],
  );

  const savedIds = useMemo(() => new Set(items.map(item => item.race_id)), [items]);

  const counts = useMemo(() => computeCounts(items), [items]);

  const savingIds = useMemo(
    () => new Set(Object.keys(savingMap).filter(key => savingMap[key])),
    [savingMap],
  );

  const saveRace = useCallback(
    async (raceId, payload = {}) => {
      if (!userId) return null;
      setSavingMap(current => ({ ...current, [raceId]: true }));
      try {
        const saved = await runWithToken(token => upsertSavedRace(raceId, payload, token));
        recordMutation(userId, { type: 'upsert', raceId, item: saved });
        setSeasonState(current => {
          const baseItems = current.userId === userId ? current.items : [];
          const next = baseItems.some(item => item.race_id === raceId)
            ? baseItems.map(item => (item.race_id === raceId ? saved : item))
            : [...baseItems, saved];
          return {
            userId,
            status: 'ready',
            items: sortSavedItems(next),
            error: null,
          };
        });
        return saved;
      } finally {
        setSavingMap(current => {
          const copy = { ...current };
          delete copy[raceId];
          return copy;
        });
      }
    },
    [userId, runWithToken, recordMutation],
  );

  const removeRace = useCallback(
    async raceId => {
      if (!userId) return null;
      setSavingMap(current => ({ ...current, [raceId]: true }));
      try {
        await runWithToken(token => deleteSavedRace(raceId, token));
        recordMutation(userId, { type: 'delete', raceId });
        setSeasonState(current => {
          const baseItems = current.userId === userId ? current.items : [];
          return {
            userId,
            status: 'ready',
            items: baseItems.filter(item => item.race_id !== raceId),
            error: null,
          };
        });
      } finally {
        setSavingMap(current => {
          const copy = { ...current };
          delete copy[raceId];
          return copy;
        });
      }
    },
    [userId, runWithToken, recordMutation],
  );

  const clearAllSavedRaces = useCallback(
    async (tokenOverride = null) => {
      if (tokenOverride) {
        const result = await clearSeason(tokenOverride);
        if (userId) recordMutation(userId, { type: 'clear' });
        setSeasonState({
          userId: null,
          status: 'idle',
          items: EMPTY_LIST,
          error: null,
        });
        return result;
      }
      if (!userId) return { contract_version: '2.0.0', deleted_count: 0 };
      const result = await runWithToken(token => clearSeason(token));
      recordMutation(userId, { type: 'clear' });
      setSeasonState({
        userId: null,
        status: 'idle',
        items: EMPTY_LIST,
        error: null,
      });
      return result;
    },
    [userId, runWithToken, recordMutation],
  );

  useEffect(() => {
    if (!userId || !pendingSaveRaceId) return undefined;
    const key = `${userId}:${pendingSaveRaceId}`;
    if (consumedPendingRef.current === key) return undefined;
    consumedPendingRef.current = key;
    const targetRaceId = pendingSaveRaceId;
    let cancelled = false;

    (async () => {
      try {
        const saved = await runWithToken(token =>
          upsertSavedRace(targetRaceId, { status: 'interested' }, token),
        );
        if (cancelled) return;
        recordMutation(userId, { type: 'upsert', raceId: targetRaceId, item: saved });
        setSeasonState(current => {
          const baseItems = current.userId === userId ? current.items : [];
          const next = baseItems.some(item => item.race_id === targetRaceId)
            ? baseItems.map(item => (item.race_id === targetRaceId ? saved : item))
            : [...baseItems, saved];
          return {
            userId,
            status: 'ready',
            items: sortSavedItems(next),
            error: null,
          };
        });
        setPendingSaveRaceId(current => (current === targetRaceId ? null : current));
        onPendingSaveResultRef.current?.({ ok: true, raceId: targetRaceId, item: saved });
      } catch (err) {
        if (cancelled) return;
        setPendingSaveRaceId(current => (current === targetRaceId ? null : current));
        onPendingSaveResultRef.current?.({ ok: false, raceId: targetRaceId, error: err });
      } finally {
        if (consumedPendingRef.current === key) {
          consumedPendingRef.current = null;
        }
      }
    })();

    return () => {
      cancelled = true;
      if (consumedPendingRef.current === key) {
        consumedPendingRef.current = null;
      }
    };
  }, [userId, pendingSaveRaceId, runWithToken, recordMutation]);

  const consumePendingSave = useCallback(() => {
    if (!userId || !pendingSaveRaceId) return null;
    const raceId = pendingSaveRaceId;
    setPendingSaveRaceId(null);
    return saveRace(raceId, { status: 'interested' });
  }, [userId, pendingSaveRaceId, saveRace]);

  return {
    items,
    total: items.length,
    counts,
    savedByRaceId,
    savedIds,
    status,
    error,
    savingIds,
    pendingSaveRaceId,
    setPendingSaveRaceId,
    consumePendingSave,
    refreshSeason: () => setAttempt(value => value + 1),
    saveRace,
    removeRace,
    clearAllSavedRaces,
  };
}

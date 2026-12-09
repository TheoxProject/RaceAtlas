/**
 * HTTP client for Neon Auth runtime config and My Season CRUD endpoints.
 */
import { fetchJson } from './client.js';

async function requestAuthed(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) {
    let body = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    const error = new Error(body?.message || 'Service temporairement indisponible.');
    error.status = response.status;
    error.code = body?.code || null;
    throw error;
  }
  return response.json();
}

export function fetchAuthConfig(signal, request = fetchJson) {
  return request('/api/v1/auth/config', signal);
}

export function fetchSeason(token, signal) {
  return requestAuthed('/api/v1/me/season', {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
}

export function upsertSavedRace(raceId, payload, token) {
  return requestAuthed(`/api/v1/me/season/${encodeURIComponent(raceId)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload || {}),
  });
}

export function deleteSavedRace(raceId, token) {
  return requestAuthed(`/api/v1/me/season/${encodeURIComponent(raceId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function clearSeason(token) {
  return requestAuthed('/api/v1/me/season', {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
}

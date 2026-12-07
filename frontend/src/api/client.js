/**
 * Thin HTTP client for fetching V2 catalog filter options and matching race starts.
 */

/**
 * Fetch and parse JSON from an API endpoint, attaching HTTP status on failure.
 */
export async function fetchJson(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    const error = new Error('Service temporairement indisponible.');
    error.status = response.status;
    throw error;
  }
  return response.json();
}

/**
 * Fetch available categories, disciplines, race types, and AURA departments.
 */
export function fetchOptions(signal, request = fetchJson) {
  return request('/api/v1/catalog/options', signal);
}

/**
 * Fetch located and unlocated race starts matching the supplied filter payload.
 */
export function fetchRaces(filter, signal, request = fetchJson) {
  const params = new URLSearchParams({ filter: JSON.stringify(filter) });
  return request(`/api/v1/races?${params}`, signal);
}

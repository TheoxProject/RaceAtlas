/**
 * My Season status metadata, labels, and user display helpers.
 */

export const SEASON_STATUSES = [
  { code: 'interested', label: 'Intéressé' },
  { code: 'planned', label: 'Prévu' },
  { code: 'registered', label: 'Inscrit' },
  { code: 'completed', label: 'Terminé' },
];

export const SEASON_STATUS_BY_CODE = Object.fromEntries(
  SEASON_STATUSES.map(status => [status.code, status]),
);

export function seasonStatusLabel(code) {
  return SEASON_STATUS_BY_CODE[code]?.label || code || 'Intéressé';
}

export function userInitials(user) {
  if (!user) return '';
  const source = (user.name || user.email || '').trim();
  if (!source) return 'U';
  const parts = source
    .split(/[\s@._-]+/)
    .map(part => part.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return parts[0].slice(0, 2).toUpperCase();
}

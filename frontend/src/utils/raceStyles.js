/**
 * Color palette and French labels mapping disciplines and race types to map markers.
 */
import { SPORTS, TYPES } from './constants.js';

const COLOR_MAP = {
  neutral: '#475569',
  road_race: '#9a3412',
  time_trial: '#1d4ed8',
  hill_climb: '#6d28d9',
  cyclosportive: '#ea580c',
  randonnee: '#059669',
  cycling_school: '#0284c7',
  track: '#9d174d',
  cyclocross: '#b91c1c',
  gravel_race: '#a16207',
  xco: '#3f6212',
  enduro: '#0f766e',
  downhill: '#155e75',
};

export const raceStyles = Object.entries(COLOR_MAP).map(([key, color], id) => {
  const [disciplines, typeLabel] = TYPES[key] || [];
  return {
    id,
    key,
    color,
    label: key === 'neutral' ? 'Types variés sur la commune' : typeLabel || SPORTS[key],
    discipline: Array.isArray(disciplines) ? disciplines[0] : disciplines || key,
  };
});

const stylesByKey = new Map(raceStyles.map(style => [style.key, style]));
export const neutralStyle = stylesByKey.get('neutral');

/**
 * Resolve the visual style entry for a single race start.
 */
export function raceStyle(race) {
  return stylesByKey.get(race.race_type) || stylesByKey.get(race.discipline) || neutralStyle;
}

/**
 * Build a human-readable discipline + race-type label for cards and tooltips.
 */
export function raceStyleLabel(race, style = raceStyle(race)) {
  const sportLabel = SPORTS[race.discipline];
  if (!sportLabel) return style.label;
  return sportLabel === style.label ? style.label : `${sportLabel} · ${style.label}`;
}

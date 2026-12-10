/**
 * Discipline-grouped color palette, per-type Lucide icons, and French labels for map markers and UI.
 */
import { SPORTS, TYPES } from './constants.js';

const PALETTE = {
  road: {
    base: '#b91c1c',
    flagshipIcon: 'bike',
    types: {
      road_race: '#b91c1c',
      time_trial: '#991b1b',
      hill_climb: '#7f1d1d',
      cyclosportive: '#9a3412',
      randonnee: '#be123c',
      cycling_school: '#e11d48',
    },
  },
  track: {
    base: '#1d4ed8',
    flagshipIcon: 'infinity',
    types: {
      track: '#1d4ed8',
      cycling_school: '#0369a1',
    },
  },
  cyclocross: {
    base: '#7e22ce',
    flagshipIcon: 'snowflake',
    types: {
      cyclocross: '#7e22ce',
      cycling_school: '#a21caf',
    },
  },
  gravel: {
    base: '#a16207',
    flagshipIcon: 'route',
    types: {
      gravel_race: '#a16207',
      cyclosportive: '#854d0e',
      randonnee: '#92400e',
    },
  },
  mtb: {
    base: '#15803d',
    flagshipIcon: 'trees',
    types: {
      xco: '#15803d',
      enduro: '#166534',
      downhill: '#14532d',
      randonnee: '#4d7c0f',
      cycling_school: '#047857',
    },
  },
};

const TYPE_ICONS = {
  road_race: 'bike',
  time_trial: 'timer',
  hill_climb: 'mountain',
  cyclosportive: 'users',
  randonnee: 'map',
  cycling_school: 'graduation-cap',
  track: 'infinity',
  cyclocross: 'snowflake',
  gravel_race: 'route',
  xco: 'trees',
  enduro: 'chevrons-down',
  downhill: 'arrow-down-right',
};

const rawStyles = [
  {
    key: 'neutral',
    color: '#475569',
    icon: 'layers',
    label: 'Plusieurs disciplines',
    mixed: true,
    discipline: null,
    type: null,
  },
];

for (const discipline of Object.keys(SPORTS)) {
  const palette = PALETTE[discipline];
  rawStyles.push({
    key: `${discipline}:*`,
    discipline,
    type: null,
    color: palette.base,
    icon: palette.flagshipIcon,
    mixed: true,
    label: `${SPORTS[discipline]} · plusieurs types`,
  });
}

for (const discipline of Object.keys(SPORTS)) {
  const palette = PALETTE[discipline];
  for (const [type, [allowedDisciplines, typeLabel]] of Object.entries(TYPES)) {
    if (!allowedDisciplines.includes(discipline)) continue;
    rawStyles.push({
      key: `${discipline}:${type}`,
      discipline,
      type,
      color: palette.types[type] || palette.base,
      icon: TYPE_ICONS[type] || palette.flagshipIcon,
      mixed: false,
      label: typeLabel,
    });
  }
}

export const raceStyles = rawStyles.map((entry, id) => ({ id, ...entry }));

const stylesByKey = new Map(raceStyles.map(style => [style.key, style]));
export const neutralStyle = stylesByKey.get('neutral');

/**
 * Resolve the mixed-types style for a single discipline.
 */
export function disciplineMixedStyle(discipline) {
  return stylesByKey.get(`${discipline}:*`) || neutralStyle;
}

/**
 * Resolve the visual style entry for a single race start.
 */
export function raceStyle(race) {
  return (
    stylesByKey.get(`${race.discipline}:${race.race_type}`) ||
    stylesByKey.get(`${race.discipline}:*`) ||
    neutralStyle
  );
}

/**
 * Build a human-readable discipline + race-type label for cards and tooltips.
 */
export function raceStyleLabel(race, style = raceStyle(race)) {
  const sportLabel = SPORTS[race.discipline];
  if (!sportLabel) return style.label;
  if (sportLabel === style.label || style.label.startsWith(`${sportLabel} · `)) {
    return style.label;
  }
  return `${sportLabel} · ${style.label}`;
}

/**
 * Return legend groups filtered by the active discipline and race-type checkboxes.
 */
export function legendGroups({ disciplines = [], types = [] } = {}) {
  const activeDisciplines = disciplines.length
    ? Object.keys(SPORTS).filter(code => disciplines.includes(code))
    : Object.keys(SPORTS);

  const groups = [];
  for (const discipline of activeDisciplines) {
    const items = raceStyles.filter(
      style =>
        !style.mixed &&
        style.discipline === discipline &&
        (types.length === 0 || types.includes(style.type)),
    );
    if (items.length > 0) {
      groups.push({
        discipline,
        label: SPORTS[discipline],
        items,
      });
    }
  }
  return groups;
}

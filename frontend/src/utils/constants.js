/**
 * Shared static labels for AURA departments, cycling disciplines, race types, and dates.
 */

export const SPORTS = {
  road: 'Route',
  track: 'Piste',
  cyclocross: 'Cyclo-cross',
  gravel: 'Gravel',
  mtb: 'VTT',
};

export const TYPES = {
  road_race: [['road'], 'Course en ligne'],
  time_trial: [['road'], 'Contre-la-montre'],
  hill_climb: [['road'], 'Grimpée'],
  cyclosportive: [['road', 'gravel'], 'Cyclosportive'],
  randonnee: [['road', 'gravel', 'mtb'], 'Randonnée'],
  cycling_school: [['road', 'track', 'cyclocross', 'mtb'], 'École de cyclisme'],
  track: [['track'], 'Piste'],
  gravel_race: [['gravel'], 'Gravel'],
  xco: [['mtb'], 'Cross-country'],
  enduro: [['mtb'], 'Enduro'],
  downhill: [['mtb'], 'Descente'],
  cyclocross: [['cyclocross'], 'Cyclo-cross'],
};

export const DEPARTMENTS = {
  '01': 'Ain',
  '03': 'Allier',
  '07': 'Ardèche',
  '15': 'Cantal',
  '26': 'Drôme',
  '38': 'Isère',
  '42': 'Loire',
  '43': 'Haute-Loire',
  '63': 'Puy-de-Dôme',
  '69': 'Rhône',
  '73': 'Savoie',
  '74': 'Haute-Savoie',
};

export const MONTHS = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

export const WEEKDAYS = [
  'Lundi',
  'Mardi',
  'Mercredi',
  'Jeudi',
  'Vendredi',
  'Samedi',
  'Dimanche',
];

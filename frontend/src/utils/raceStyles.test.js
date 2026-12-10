/**
 * Unit tests for race-type icons, discipline color resolution, legend filtering, and commune grouping.
 */
import { describe, expect, it } from 'vitest';
import { SPORTS, TYPES } from './constants.js';
import { buildCommuneGeoJson, groupRacesByCommune } from './mapGroups.js';
import {
  disciplineMixedStyle,
  legendGroups,
  neutralStyle,
  raceStyle,
  raceStyleLabel,
  raceStyles,
} from './raceStyles.js';

describe('raceStyles and mapGroups', () => {
  it('resolves distinct styles for race types and combined labels', () => {
    const roadRace = { discipline: 'road', race_type: 'road_race' };
    expect(raceStyle(roadRace).key).toBe('road:road_race');
    expect(raceStyle(roadRace).icon).toBe('road-bike');
    expect(raceStyleLabel(roadRace)).toBe('Route · Course en ligne');

    const clm = { discipline: 'road', race_type: 'time_trial' };
    const style = raceStyle(clm);
    expect(style.key).toBe('road:time_trial');
    expect(style.icon).toBe('timer');
    expect(raceStyleLabel(clm, style)).toBe('Route · Contre-la-montre');

    const cyclo = { discipline: 'road', race_type: 'cyclosportive' };
    expect(raceStyle(cyclo).key).toBe('road:cyclosportive');
    expect(raceStyle(cyclo).icon).toBe('users');
    expect(raceStyleLabel(cyclo)).toBe('Route · Cyclosportive');

    const rando = { discipline: 'mtb', race_type: 'randonnee' };
    expect(raceStyle(rando).key).toBe('mtb:randonnee');
    expect(raceStyle(rando).icon).toBe('map');
    expect(raceStyleLabel(rando)).toBe('VTT · Randonnée');

    const school = { discipline: 'cyclocross', race_type: 'cycling_school' };
    expect(raceStyle(school).key).toBe('cyclocross:cycling_school');
    expect(raceStyle(school).icon).toBe('graduation-cap');
    expect(raceStyleLabel(school)).toBe('Cyclo-cross · École de cyclisme');
  });

  it('gives shared types the same icon and discipline-specific colors', () => {
    const mtbRando = raceStyle({ discipline: 'mtb', race_type: 'randonnee' });
    const roadRando = raceStyle({ discipline: 'road', race_type: 'randonnee' });
    expect(mtbRando.icon).toBe('map');
    expect(roadRando.icon).toBe('map');
    expect(mtbRando.color).not.toBe(roadRando.color);
  });

  it('falls back to discipline mixed style or neutral for unknown combinations', () => {
    const invalidPair = raceStyle({ discipline: 'road', race_type: 'xco' });
    expect(invalidPair.id).toBe(disciplineMixedStyle('road').id);
    expect(invalidPair.mixed).toBe(true);

    const unknownDiscipline = raceStyle({ discipline: 'unknown', race_type: 'road_race' });
    expect(unknownDiscipline.id).toBe(neutralStyle.id);
  });

  it('gives every same-discipline mixed style the layers icon and sport base color', () => {
    for (const discipline of Object.keys(SPORTS)) {
      const mixed = disciplineMixedStyle(discipline);
      expect(mixed.mixed).toBe(true);
      expect(mixed.icon).toBe('layers');
      expect(mixed.color).toMatch(/^#[0-9a-f]{6}$/i);
      expect(mixed.color).not.toBe(neutralStyle.color);
    }
  });

  it('defines a color and icon for all 18 valid discipline/type pairs', () => {
    const pairs = [];
    for (const discipline of Object.keys(SPORTS)) {
      for (const [type, [allowed]] of Object.entries(TYPES)) {
        if (allowed.includes(discipline)) {
          pairs.push({ discipline, race_type: type });
        }
      }
    }
    expect(pairs).toHaveLength(18);
    for (const pair of pairs) {
      const style = raceStyle(pair);
      expect(style.mixed).toBe(false);
      expect(style.color).toMatch(/^#[0-9a-f]{6}$/i);
      expect(style.icon).toBeTruthy();
    }
    expect(raceStyles.filter(s => !s.mixed)).toHaveLength(18);
  });

  it('filters legendGroups according to discipline and type selections', () => {
    const allGroups = legendGroups({});
    expect(allGroups).toHaveLength(5);
    expect(allGroups.reduce((sum, g) => sum + g.items.length, 0)).toBe(18);

    const mtbOnly = legendGroups({ disciplines: ['mtb'] });
    expect(mtbOnly).toHaveLength(1);
    expect(mtbOnly[0].discipline).toBe('mtb');
    expect(mtbOnly[0].items).toHaveLength(5);

    const xcoOnly = legendGroups({ disciplines: ['road', 'mtb'], types: ['xco'] });
    expect(xcoOnly).toHaveLength(1);
    expect(xcoOnly[0].discipline).toBe('mtb');
    expect(xcoOnly[0].items).toHaveLength(1);
    expect(xcoOnly[0].items[0].type).toBe('xco');

    const randoAcrossSports = legendGroups({ types: ['randonnee'] });
    expect(randoAcrossSports.map(g => g.discipline)).toEqual(['road', 'gravel', 'mtb']);
  });

  it('groups same-commune starts using discipline mixed style or neutral across disciplines', () => {
    const groups = groupRacesByCommune([
      {
        id: 'r1',
        discipline: 'road',
        race_type: 'time_trial',
        location: { commune_id: 'c1', commune_name: 'Chambéry', coordinates: [5.91, 45.56] },
      },
      {
        id: 'r2',
        discipline: 'road',
        race_type: 'road_race',
        location: { commune_id: 'c1', commune_name: 'Chambéry', coordinates: [5.91, 45.56] },
      },
      {
        id: 'r3',
        discipline: 'road',
        race_type: 'road_race',
        location: { commune_id: 'c2', commune_name: 'Annecy', coordinates: [6.12, 45.9] },
      },
      {
        id: 'r4',
        discipline: 'mtb',
        race_type: 'xco',
        location: { commune_id: 'c2', commune_name: 'Annecy', coordinates: [6.12, 45.9] },
      },
      {
        id: 'r5',
        discipline: 'road',
        race_type: 'road_race',
        location: { commune_id: 'c3', commune_name: 'Non localisée', coordinates: null },
      },
    ]);

    expect(groups).toHaveLength(2);
    expect(groups[0].raceIds).toEqual(['r1', 'r2']);
    expect(groups[0].styleId).toBe(disciplineMixedStyle('road').id);

    expect(groups[1].raceIds).toEqual(['r3', 'r4']);
    expect(groups[1].styleId).toBe(neutralStyle.id);

    const geojson = buildCommuneGeoJson(groups);
    expect(geojson.features[0].properties.race_count).toBe(2);
  });
});

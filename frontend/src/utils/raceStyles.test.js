/**
 * Unit tests for race-type color resolution and commune GeoJSON grouping.
 */
import { describe, expect, it } from 'vitest';
import { buildCommuneGeoJson, groupRacesByCommune } from './mapGroups.js';
import { neutralStyle, raceStyle, raceStyleLabel } from './raceStyles.js';

describe('raceStyles and mapGroups', () => {
  it('resolves distinct styles for race types and combined labels', () => {
    const clm = { discipline: 'road', race_type: 'time_trial' };
    const style = raceStyle(clm);
    expect(style.key).toBe('time_trial');
    expect(raceStyleLabel(clm, style)).toBe('Route · Contre-la-montre');

    const cyclo = { discipline: 'road', race_type: 'cyclosportive' };
    expect(raceStyle(cyclo).key).toBe('cyclosportive');
    expect(raceStyleLabel(cyclo)).toBe('Route · Cyclosportive');

    const rando = { discipline: 'mtb', race_type: 'randonnee' };
    expect(raceStyle(rando).key).toBe('randonnee');
    expect(raceStyleLabel(rando)).toBe('VTT · Randonnée');

    const school = { discipline: 'cyclocross', race_type: 'cycling_school' };
    expect(raceStyle(school).key).toBe('cycling_school');
    expect(raceStyleLabel(school)).toBe('Cyclo-cross · École de cyclisme');
  });

  it('groups same-commune starts and marks mixed types as neutral', () => {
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
        location: { commune_id: 'c2', commune_name: 'Non localisée', coordinates: null },
      },
    ]);

    expect(groups).toHaveLength(1);
    expect(groups[0].raceIds).toEqual(['r1', 'r2']);
    expect(groups[0].styleId).toBe(neutralStyle.id);

    const geojson = buildCommuneGeoJson(groups);
    expect(geojson.features[0].properties.race_count).toBe(2);
  });
});

/**
 * Groups located race starts by commune into MapLibre GeoJSON point features.
 */
import { disciplineMixedStyle, neutralStyle, raceStyle } from './raceStyles.js';

/**
 * Group located race starts by commune_id and compute uniform vs mixed marker styling.
 */
export function groupRacesByCommune(races, savedIds = null) {
  const groups = new Map();
  for (const race of races) {
    const coords = race.location?.coordinates;
    if (!coords) continue;
    const communeId = race.location.commune_id;
    if (!groups.has(communeId)) {
      groups.set(communeId, {
        id: communeId,
        name: race.location.commune_name,
        coordinates: coords,
        races: [],
      });
    }
    groups.get(communeId).races.push(race);
  }
  return [...groups.values()].map(group => {
    const firstStyle = raceStyle(group.races[0]).id;
    const firstDiscipline = group.races[0].discipline;
    let styleId;
    if (group.races.every(race => raceStyle(race).id === firstStyle)) {
      styleId = firstStyle;
    } else if (
      firstDiscipline &&
      group.races.every(race => race.discipline === firstDiscipline)
    ) {
      styleId = disciplineMixedStyle(firstDiscipline).id;
    } else {
      styleId = neutralStyle.id;
    }
    const savedCount = savedIds
      ? group.races.filter(race => savedIds.has(race.id)).length
      : 0;
    return {
      ...group,
      raceIds: group.races.map(race => race.id),
      styleId,
      savedCount,
    };
  });
}

/**
 * Convert commune groups into a GeoJSON FeatureCollection for MapLibre clustering.
 */
export function buildCommuneGeoJson(groups) {
  return {
    type: 'FeatureCollection',
    features: groups.map(group => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: group.coordinates },
      properties: {
        commune_id: group.id,
        commune_name: group.name,
        race_count: group.raceIds.length,
        saved_count: group.savedCount || 0,
        race_ids: JSON.stringify(group.raceIds),
        style_min: group.styleId,
        style_max: group.styleId,
      },
    })),
  };
}

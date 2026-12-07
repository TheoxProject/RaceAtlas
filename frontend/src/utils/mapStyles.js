/**
 * Keyless basemap style definitions and attribution metadata for RaceAtlas.
 */

export const DEFAULT_BASEMAP = 'liberty';

export const MAP_STYLES = [
  {
    id: 'liberty',
    label: 'Classique',
    previewClass: 'thumb-liberty',
    attribution: 'osm',
    style: 'https://tiles.openfreemap.org/styles/liberty',
  },
  {
    id: 'positron',
    label: 'Épuré',
    previewClass: 'thumb-positron',
    attribution: 'osm',
    style: 'https://tiles.openfreemap.org/styles/positron',
  },
  {
    id: 'plan_ign',
    label: 'Plan IGN',
    previewClass: 'thumb-plan-ign',
    attribution: 'ign',
    style: {
      version: 8,
      sources: {
        'plan-ign': {
          type: 'raster',
          tiles: [
            'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',
          ],
          tileSize: 256,
          minzoom: 0,
          maxzoom: 19,
          attribution: '© IGN / Géoplateforme',
        },
      },
      layers: [
        {
          id: 'plan-ign-layer',
          type: 'raster',
          source: 'plan-ign',
        },
      ],
    },
  },
  {
    id: 'satellite',
    label: 'Satellite IGN',
    previewClass: 'thumb-satellite',
    attribution: 'ign',
    style: {
      version: 8,
      sources: {
        'satellite-ign': {
          type: 'raster',
          tiles: [
            'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',
          ],
          tileSize: 256,
          minzoom: 0,
          maxzoom: 19,
          attribution: '© IGN / Géoplateforme',
        },
      },
      layers: [
        {
          id: 'satellite-ign-layer',
          type: 'raster',
          source: 'satellite-ign',
        },
      ],
    },
  },
];

/**
 * Return the basemap configuration matching the given ID, defaulting to Classique.
 */
export function getMapStyle(id) {
  return MAP_STYLES.find(item => item.id === id) || MAP_STYLES[0];
}

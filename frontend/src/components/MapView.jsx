/**
 * Full-viewport MapLibre GL JS canvas supporting 2.5D/3D terrain and commune clusters.
 */
import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { buildCommuneGeoJson, groupRacesByCommune } from '../utils/mapGroups.js';
import { neutralStyle, raceStyles } from '../utils/raceStyles.js';

const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
const DEM_URL = 'https://tiles.mapterhorn.com/tilejson.json';
const EMPTY_COLLECTION = { type: 'FeatureCollection', features: [] };
const POINT_STYLE_EXPR = [
  'case',
  ['==', ['get', 'style_min'], ['get', 'style_max']],
  ['get', 'style_min'],
  neutralStyle.id,
];

export function MapView({
  races,
  mode,
  setMode,
  onReliefError,
  onSelectCommune,
  chooseCenter,
  onPickCenter,
  visible = true,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const latestRef = useRef({});
  const [warning, setWarning] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    latestRef.current = { onSelectCommune, chooseCenter, onPickCenter, visible };
  });

  useEffect(() => {
    let map;
    let markers = [];
    let resizeObserver;
    let active = true;
    let markerSignature = '';

    const failTerrain = () => {
      if (!map?.getSource('elevation')) return;
      map.setTerrain(null);
      if (map.getLayer('relief')) map.setLayoutProperty('relief', 'visibility', 'none');
      setMode('altitude');
      onReliefError(true);
      setWarning('Le relief est indisponible. La carte et les courses restent accessibles.');
    };

    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: STYLE_URL,
        center: [4.9, 45.45],
        zoom: 6.8,
        pitch: 35,
        bearing: -12,
        attributionControl: false,
        canvasContextAttributes: { antialias: true },
      });
      mapRef.current = map;

      const recordCamera = () => {
        if (!containerRef.current) return;
        containerRef.current.dataset.camera = JSON.stringify({
          center: map.getCenter().toArray(),
          zoom: map.getZoom(),
          bearing: map.getBearing(),
          pitch: map.getPitch(),
        });
      };

      recordCamera();
      map.on('moveend', recordCamera);
      map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
      map.getCanvas().setAttribute('aria-label', 'Carte des courses en Auvergne-Rhône-Alpes');

      map.on('error', event => {
        if (
          ['elevation', 'terrain-elevation'].includes(event.sourceId) ||
          event.error?.message?.includes('mapterhorn')
        ) {
          failTerrain();
        } else {
          setWarning('Le fond de carte est partiellement indisponible.');
        }
      });

      map.on('webglcontextlost', () => {
        setWarning('L’affichage de la carte est interrompu. Consultez les courses via la liste.');
      });

      map.once('style.load', () => {
        if (!active) return;
        map.addSource('elevation', {
          type: 'raster-dem',
          url: DEM_URL,
          tileSize: 512,
          encoding: 'terrarium',
          attribution: '© Mapterhorn',
        });
        map.addLayer({
          id: 'relief',
          type: 'hillshade',
          source: 'elevation',
          paint: {
            'hillshade-exaggeration': 0.35,
            'hillshade-shadow-color': '#4d5e57',
            'hillshade-highlight-color': '#fff8e8',
          },
        });
        map.addSource('communes', {
          type: 'geojson',
          data: EMPTY_COLLECTION,
          cluster: true,
          clusterRadius: 52,
          clusterMaxZoom: 11,
          clusterProperties: {
            race_count: ['+', ['get', 'race_count']],
            style_min: ['min', ['get', 'style_min']],
            style_max: ['max', ['get', 'style_max']],
          },
        });
        map.addLayer({
          id: 'race-points',
          type: 'circle',
          source: 'communes',
          paint: {
            'circle-radius': 12,
            'circle-color': [
              'match',
              POINT_STYLE_EXPR,
              ...raceStyles.flatMap(({ id, color }) => [id, color]),
              neutralStyle.color,
            ],
            'circle-stroke-width': 3,
            'circle-stroke-color': '#ffffff',
          },
        });
        setReady(true);
        containerRef.current.dataset.ready = 'true';
      });

      const renderMarkers = () => {
        if (map.getTerrain() && containerRef.current) {
          const elevation = map.queryTerrainElevation(map.getCenter());
          if (elevation != null) {
            containerRef.current.dataset.elevation = String(elevation);
          }
        }
        if (!map.getLayer('race-points')) return;
        const seen = new Set();
        const visibleFeatures = [];

        for (const feature of map.queryRenderedFeatures({ layers: ['race-points'] })) {
          const properties = feature.properties;
          const key = properties.cluster
            ? `cluster-${properties.cluster_id}`
            : properties.commune_id;
          if (seen.has(key)) continue;
          seen.add(key);

          const ids = properties.cluster ? [] : JSON.parse(properties.race_ids);
          const style =
            properties.style_min === properties.style_max
              ? raceStyles[properties.style_min]
              : neutralStyle;
          visibleFeatures.push({
            feature,
            properties,
            key,
            ids,
            style: style || neutralStyle,
          });
        }

        const signature = JSON.stringify(
          visibleFeatures
            .map(({ key, properties, feature, style }) => [
              key,
              properties.race_count,
              properties.race_ids,
              feature.geometry.coordinates,
              style.id,
            ])
            .sort(),
        );
        if (signature === markerSignature) return;
        markerSignature = signature;

        markers.forEach(marker => marker.remove());
        markers = [];

        for (const { feature, properties, ids, style } of visibleFeatures) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = properties.cluster ? 'race-marker cluster-marker' : 'race-marker';
          button.textContent = properties.race_count;
          button.style.setProperty('--race-type-color', style.color);
          button.title = properties.cluster
            ? `${properties.race_count} départs regroupés`
            : `${properties.commune_name} · ${style.label}`;
          button.setAttribute(
            'aria-label',
            properties.cluster
              ? `${properties.race_count} départs regroupés, agrandir`
              : `${properties.race_count} départ${properties.race_count > 1 ? 's' : ''} à ${properties.commune_name}`,
          );
          button.addEventListener('click', async event => {
            event.stopPropagation();
            if (properties.cluster) {
              try {
                const zoom = await map
                  .getSource('communes')
                  .getClusterExpansionZoom(properties.cluster_id);
                map.easeTo({ center: feature.geometry.coordinates, zoom, duration: 400 });
              } catch {
                /* A newer GeoJSON update replaced this cluster. */
              }
            } else {
              latestRef.current.onSelectCommune(ids, properties.commune_name);
            }
          });
          markers.push(
            new maplibregl.Marker({ element: button })
              .setLngLat(feature.geometry.coordinates)
              .addTo(map),
          );
        }
      };

      map.on('render', renderMarkers);
      map.on('click', event => {
        if (latestRef.current.chooseCenter) {
          latestRef.current.onPickCenter([event.lngLat.lng, event.lngLat.lat]);
        }
      });

      resizeObserver = new ResizeObserver(() => {
        if (latestRef.current.visible) map.resize();
      });
      resizeObserver.observe(containerRef.current);
    } catch {
      queueMicrotask(() => {
        if (active) {
          setWarning('La carte est indisponible sur cet appareil. Consultez les courses via la liste.');
        }
      });
    }

    return () => {
      active = false;
      resizeObserver?.disconnect();
      markers.forEach(marker => marker.remove());
      map?.remove();
      mapRef.current = null;
    };
  }, [setMode, onReliefError]);

  useEffect(() => {
    if (!ready || !mapRef.current) return;
    const groups = groupRacesByCommune(races);
    mapRef.current.getSource('communes').setData(buildCommuneGeoJson(groups));
  }, [races, ready]);

  useEffect(() => {
    if (!ready || !mapRef.current) return;
    const map = mapRef.current;
    containerRef.current.dataset.terrain = mode;
    if (mode === 'summit') {
      if (!map.getSource('terrain-elevation')) {
        map.addSource('terrain-elevation', {
          type: 'raster-dem',
          url: DEM_URL,
          tileSize: 512,
          encoding: 'terrarium',
          attribution: '© Mapterhorn',
        });
      }
      map.setTerrain({ source: 'terrain-elevation', exaggeration: 1.3 });
      map.easeTo({ pitch: 60, duration: 500 });
    } else {
      map.setTerrain(null);
      if (map.getPitch() !== 35 || map.isEasing()) {
        map.easeTo({ pitch: 35, duration: 500 });
      }
    }
  }, [mode, ready]);

  useEffect(() => {
    if (visible && ready) {
      mapRef.current?.resize();
    }
  }, [visible, ready]);

  return (
    <>
      <div
        className={`map-canvas ${chooseCenter ? 'choosing-center' : ''}`}
        ref={containerRef}
      />
      {warning && (
        <p className="map-warning" role="status">
          {warning}
        </p>
      )}
      <div className="map-attribution">
        <span>
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            © OpenStreetMap
          </a>{' '}
          ·{' '}
          <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">
            OpenMapTiles
          </a>{' '}
          ·{' '}
          <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">
            OpenFreeMap
          </a>{' '}
          ·{' '}
          <a href="https://mapterhorn.com/attribution" target="_blank" rel="noreferrer">
            © Mapterhorn
          </a>
        </span>
        <span>Centres de communes AURA · 12 départements</span>
      </div>
    </>
  );
}

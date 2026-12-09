/**
 * Contract verification tests validating OpenAPI specs, JSON schemas, and V2 payloads.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve as pathResolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkSchema, valid } from './schema-validator.mjs';

const root = pathResolve(dirname(fileURLToPath(import.meta.url)), '../..');
const readJson = rel => JSON.parse(readFileSync(pathResolve(root, rel), 'utf8'));

const catalogSchema = readJson('contracts/catalog.schema.json');
const optionsSchema = readJson('contracts/catalog-options.schema.json');
const seasonSchema = readJson('contracts/season.schema.json');
const openapi = readJson('contracts/openapi.json');

const sampleRace = {
  id: 'demo-thonon-access',
  name: 'GP de Thonon — Départ Access',
  event_name: 'Grand Prix de la Ville de Thonon',
  race_date: '2026-05-16',
  start_time: '09:00',
  discipline: 'road',
  race_type: 'road_race',
  organizer: 'UC Thonon',
  status: 'scheduled',
  source_url: null,
  location: {
    commune_id: 'commune-thonon',
    insee_code: '74281',
    commune_name: 'Thonon-les-Bains',
    department: '74',
    coordinates: [6.4792, 46.3705],
  },
  categories: [
    { code: 'access_1', label: 'Access 1' },
    { code: 'access_2', label: 'Access 2' },
  ],
};

test('V2 schemas and OpenAPI endpoints are structurally valid', () => {
  checkSchema(catalogSchema);
  checkSchema(optionsSchema);
  checkSchema(seasonSchema);
  assert.equal(openapi.openapi, '3.1.0');
  assert.deepEqual(
    Object.keys(openapi.paths).sort(),
    [
      '/api/v1/auth/config',
      '/api/v1/catalog/options',
      '/api/v1/me/season',
      '/api/v1/me/season/{race_id}',
      '/api/v1/races',
      '/api/v1/races/{race_id}',
    ],
  );
  assert.equal(openapi.paths['/api/v1/me/season'].delete.operationId, 'clearMySeason');
  assert.equal(openapi.components.securitySchemes.BearerAuth.type, 'http');
});

test('RacePage and CatalogOptions accept valid V2 payloads', () => {
  const page = {
    contract_version: '2.0.0',
    total: 1,
    unlocated_count: 0,
    unlocated_ids: [],
    items: [sampleRace],
    unlocated_items: [],
  };
  assert.equal(valid(catalogSchema, page), true);

  const options = {
    contract_version: '2.0.0',
    categories: [{ code: 'elite', label: 'Élite' }],
    disciplines: [{ code: 'road', label: 'Route' }],
    race_types: [
      { code: 'road_race', discipline: 'road', label: 'Course en ligne' },
      { code: 'cyclosportive', discipline: 'road', label: 'Cyclosportive' },
      { code: 'randonnee', discipline: 'mtb', label: 'Randonnée' },
      { code: 'cycling_school', discipline: 'cyclocross', label: 'École de cyclisme' },
    ],
    departments: [{ code: '74', name: 'Haute-Savoie' }],
  };
  assert.equal(valid(optionsSchema, options), true);

  for (const raceType of ['cyclosportive', 'randonnee', 'cycling_school']) {
    assert.equal(
      valid(catalogSchema.$defs.Race, { ...sampleRace, race_type: raceType }, catalogSchema),
      true,
    );
  }
});

test('Invalid coordinates, departments, start times, and unknown fields are rejected', () => {
  assert.equal(
    valid(catalogSchema.$defs.Race, { ...sampleRace, start_time: '25:00' }, catalogSchema),
    false,
  );
  assert.equal(
    valid(
      catalogSchema.$defs.Race,
      { ...sampleRace, location: { ...sampleRace.location, department: '75' } },
      catalogSchema,
    ),
    false,
  );
  assert.equal(
    valid(
      catalogSchema.$defs.Race,
      { ...sampleRace, location: { ...sampleRace.location, coordinates: [181, 45] } },
      catalogSchema,
    ),
    false,
  );
  assert.equal(
    valid(catalogSchema.$defs.Race, { ...sampleRace, unexpected: true }, catalogSchema),
    false,
  );
});

test('Geography and filter schemas enforce exclusive modes and bounds', () => {
  assert.equal(
    valid(
      catalogSchema.$defs.Filter,
      {
        from: '2026-01-01',
        to: '2026-12-31',
        disciplines: ['road'],
        categories: ['elite'],
        category_operator: 'and',
        geography: { mode: 'radius', center: [6.47, 46.37], radius_km: 40 },
      },
      catalogSchema,
    ),
    true,
  );
  assert.equal(
    valid(
      catalogSchema.$defs.Filter,
      {
        from: '2026-01-01',
        to: '2026-12-31',
        geography: { mode: 'departments', departments: ['75'] },
      },
      catalogSchema,
    ),
    false,
  );
  assert.equal(
    valid(
      catalogSchema.$defs.Filter,
      {
        from: '2026-01-01',
        to: '2026-12-31',
        geography: { mode: 'departments', departments: ['74'], radius_km: 10 },
      },
      catalogSchema,
    ),
    false,
  );
});

test('AuthConfig and My Season payloads validate strictly', () => {
  assert.equal(
    valid(
      seasonSchema.$defs.AuthConfig,
      {
        contract_version: '2.0.0',
        enabled: true,
        base_url: 'https://ep-demo.neonauth.eu-central-1.aws.neon.tech/neondb/auth',
        providers: { email_password: true, google: true },
      },
      seasonSchema,
    ),
    true,
  );
  assert.equal(
    valid(
      seasonSchema.$defs.SaveRaceInput,
      { status: 'registered', note: 'Objectif top 10' },
      seasonSchema,
    ),
    true,
  );
  assert.equal(
    valid(seasonSchema.$defs.SaveRaceInput, { status: 'unknown' }, seasonSchema),
    false,
  );
  assert.equal(
    valid(seasonSchema.$defs.SaveRaceInput, { note: 'x'.repeat(501) }, seasonSchema),
    false,
  );
  assert.equal(
    valid(seasonSchema.$defs.SaveRaceInput, { status: 'planned', extra: 1 }, seasonSchema),
    false,
  );
  assert.equal(
    valid(
      seasonSchema,
      {
        contract_version: '2.0.0',
        total: 1,
        counts: { interested: 0, planned: 1, registered: 0, completed: 0 },
        items: [
          {
            race_id: sampleRace.id,
            status: 'planned',
            note: 'Reconnaissance samedi',
            created_at: '2026-05-01T10:00:00+00:00',
            updated_at: '2026-05-01T10:05:00+00:00',
            race: sampleRace,
          },
        ],
      },
      seasonSchema,
    ),
    true,
  );
  assert.equal(
    valid(
      seasonSchema.$defs.DeleteResult,
      { contract_version: '2.0.0', deleted: true, race_id: sampleRace.id },
      seasonSchema,
    ),
    true,
  );
  assert.equal(
    valid(
      seasonSchema.$defs.ClearSeasonResult,
      { contract_version: '2.0.0', deleted_count: 2 },
      seasonSchema,
    ),
    true,
  );
  assert.equal(
    valid(
      seasonSchema.$defs.ClearSeasonResult,
      { contract_version: '2.0.0', deleted_count: -1 },
      seasonSchema,
    ),
    false,
  );
  assert.equal(
    valid(
      seasonSchema.$defs.ClearSeasonResult,
      { contract_version: '2.0.0', deleted_count: 0, extra: true },
      seasonSchema,
    ),
    false,
  );
});

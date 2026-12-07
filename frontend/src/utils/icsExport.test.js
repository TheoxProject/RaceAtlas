/**
 * Unit tests for RFC 5545 (.ics) export formatting and escaping.
 */
import { describe, expect, it } from 'vitest';
import { buildSeasonIcs } from './icsExport.js';

const baseRace = {
  id: 'race-thonon',
  name: 'GP de Thonon — Élite, Open',
  event_name: 'Grand Prix de la Ville de Thonon',
  race_date: '2026-05-16',
  start_time: '09:00',
  discipline: 'road',
  race_type: 'road_race',
  organizer: 'UC Thonon',
  status: 'scheduled',
  source_url: 'https://example.org/thonon',
  location: {
    commune_id: 'commune-thonon',
    insee_code: '74281',
    commune_name: 'Thonon-les-Bains',
    department: '74',
    coordinates: [6.4792, 46.3705],
  },
  categories: [],
};

describe('buildSeasonIcs', () => {
  it('formats timed and all-day VEVENT entries with status, notes, and escaping', () => {
    const ics = buildSeasonIcs(
      [
        {
          race_id: 'race-thonon',
          status: 'registered',
          note: 'Dossard 42; départ rapide',
          race: baseRace,
        },
        {
          race_id: 'race-all-day',
          status: 'planned',
          note: null,
          race: {
            ...baseRace,
            id: 'race-all-day',
            name: 'Critérium de Lyon',
            race_date: '2026-06-07',
            start_time: null,
            status: 'cancelled',
            source_url: null,
            location: {
              ...baseRace.location,
              commune_name: 'Lyon',
              department: '69',
            },
          },
        },
      ],
      new Date('2026-05-01T10:00:00Z'),
    );

    const unfolded = ics.replace(/\r\n /g, '');
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(unfolded).toContain('DTSTART;TZID=Europe/Paris:20260516T090000');
    expect(unfolded).toContain('DTEND;TZID=Europe/Paris:20260516T110000');
    expect(unfolded).toContain('SUMMARY:GP de Thonon — Élite\\, Open');
    expect(unfolded).toContain('Statut Ma saison : Inscrit');
    expect(unfolded).toContain('Dossard 42\\; départ rapide');
    expect(unfolded).toContain('DTSTART;VALUE=DATE:20260607');
    expect(unfolded).toContain('DTEND;VALUE=DATE:20260608');
    expect(unfolded).toContain('SUMMARY:[ANNULÉE] Critérium de Lyon');
  });

  it('produces an empty calendar wrapper when no saved races exist', () => {
    const ics = buildSeasonIcs([], new Date('2026-05-01T10:00:00Z'));
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).not.toContain('BEGIN:VEVENT');
    expect(ics.trim().endsWith('END:VCALENDAR')).toBe(true);
  });
});

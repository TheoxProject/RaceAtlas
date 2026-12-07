/**
 * RFC 5545 (.ics) calendar export helper for saved My Season race starts.
 */
import { TYPES } from './constants.js';
import { seasonStatusLabel } from './season.js';

function escapeIcsText(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function foldLine(line) {
  const bytes = new TextEncoder();
  if (bytes.encode(line).length <= 75) return line;
  const chunks = [];
  let current = '';
  for (const char of line) {
    const next = current + char;
    if (bytes.encode(next).length > 74 && current) {
      chunks.push(current);
      current = ` ${char}`;
    } else {
      current = next;
    }
  }
  if (current) chunks.push(current);
  return chunks.join('\r\n');
}

function formatUtcStamp(date = new Date()) {
  const iso = date.toISOString();
  return `${iso.slice(0, 4)}${iso.slice(5, 7)}${iso.slice(8, 10)}T${iso.slice(11, 13)}${iso.slice(14, 16)}${iso.slice(17, 19)}Z`;
}

function addDays(dateStr, days) {
  const [year, month, day] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

function compactDate(dateStr) {
  return dateStr.replace(/-/g, '');
}

function eventTimingLines(race) {
  if (!race.start_time) {
    const startDate = compactDate(race.race_date);
    const endDate = compactDate(addDays(race.race_date, 1));
    return [`DTSTART;VALUE=DATE:${startDate}`, `DTEND;VALUE=DATE:${endDate}`];
  }
  const [hours, minutes] = race.start_time.split(':').map(Number);
  const startDate = compactDate(race.race_date);
  const startClock = `${String(hours).padStart(2, '0')}${String(minutes).padStart(2, '0')}00`;
  const totalMinutes = hours * 60 + minutes + 120;
  const dayOffset = Math.floor(totalMinutes / 1440);
  const endMinutes = totalMinutes % 1440;
  const endDate = compactDate(addDays(race.race_date, dayOffset));
  const endClock = `${String(Math.floor(endMinutes / 60)).padStart(2, '0')}${String(endMinutes % 60).padStart(2, '0')}00`;
  return [
    `DTSTART;TZID=Europe/Paris:${startDate}T${startClock}`,
    `DTEND;TZID=Europe/Paris:${endDate}T${endClock}`,
  ];
}

export function buildSeasonIcs(items, now = new Date()) {
  const dtstamp = formatUtcStamp(now);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RaceAtlas//Ma saison//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:RaceAtlas — Ma saison',
    'X-WR-TIMEZONE:Europe/Paris',
  ];

  for (const item of items || []) {
    const race = item.race;
    if (!race) continue;
    const typeLabel = TYPES[race.race_type]?.[1] || race.race_type;
    const summaryPrefix = race.status === 'cancelled' ? '[ANNULÉE] ' : race.status === 'postponed' ? '[REPORTÉE] ' : '';
    const descParts = [
      `Statut Ma saison : ${seasonStatusLabel(item.status)}`,
      `Épreuve : ${typeLabel}`,
    ];
    if (race.organizer) descParts.push(`Organisateur : ${race.organizer}`);
    if (item.note) descParts.push(`Note : ${item.note}`);
    if (race.source_url) descParts.push(`Fiche source : ${race.source_url}`);

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:raceatlas-${race.id}@raceatlas.local`);
    lines.push(`DTSTAMP:${dtstamp}`);
    lines.push(...eventTimingLines(race));
    lines.push(`SUMMARY:${escapeIcsText(`${summaryPrefix}${race.name}`)}`);
    lines.push(
      `LOCATION:${escapeIcsText(`${race.location.commune_name} (${race.location.department})`)}`,
    );
    lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`);
    if (race.source_url) lines.push(`URL:${race.source_url}`);
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return `${lines.map(foldLine).join('\r\n')}\r\n`;
}

export function downloadSeasonIcs(items, filename = 'raceatlas-ma-saison.ics') {
  const content = buildSeasonIcs(items);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

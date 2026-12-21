import { describe, expect, it } from 'vitest';
import { CorrectionAction } from '../../../src/domain/overlaps/CorrectionAction.js';
import { createCorrection } from '../../../src/domain/overlaps/correctionTypes.js';
import { DeleteCorrection } from '../../../src/domain/overlaps/DeleteCorrection.js';
import { MoveStartCorrection } from '../../../src/domain/overlaps/MoveStartCorrection.js';
import { SplitCorrection } from '../../../src/domain/overlaps/SplitCorrection.js';
import { TrimEndCorrection } from '../../../src/domain/overlaps/TrimEndCorrection.js';
import { EntryChangeSet } from '../../../src/domain/overlaps/EntryChangeSet.js';
import { Span } from '../../../src/domain/overlaps/Span.js';
import { TimeEntry } from '../../../src/domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../../src/domain/timeEntries/TimeRange.js';
import { at, entry, range } from './overlapFixtures.js';

const EDITED = Span.of(range('09:00', '10:00'));
const NOW = at('18:00');

function correct(other, { edited = EDITED, now = NOW } = {}) {
  const correction = createCorrection(other, edited, now);
  const changes = new EntryChangeSet(entry('09:00', '10:00', { id: null }));
  correction.applyTo(changes);
  return { correction, changes };
}

const times = (timeEntry) => [timeEntry.range.start, timeEntry.range.end];

describe('CorrectionAction (#62)', () => {
  it('ist abstrakt', () => {
    expect(() => new CorrectionAction(entry('08:00', '09:30'), EDITED)).toThrow(TypeError);
  });

  it('AK-20.1 (Fall A): kürzt 08:00–09:30 auf 08:00–09:00', () => {
    const other = entry('08:00', '09:30');
    const { correction, changes } = correct(other);

    expect(correction).toBeInstanceOf(TrimEndCorrection);
    expect(correction.describe()).toBe('08:00–09:30 wird auf 08:00–09:00 gekürzt');
    expect(changes.updated).toHaveLength(1);
    expect(changes.updated[0].id).toBe(other.id);
    expect(times(changes.updated[0])).toEqual([at('08:00'), at('09:00')]);
    expect(times(other)).toEqual([at('08:00'), at('09:30')]);
  });

  it('AK-20.11 (Grenzfall): 08:00–10:00 ist Fall A und wird auf 08:00–09:00 gekürzt', () => {
    const { correction } = correct(entry('08:00', '10:00'));
    expect(correction).toBeInstanceOf(TrimEndCorrection);
    expect(correction.describe()).toBe('08:00–10:00 wird auf 08:00–09:00 gekürzt');
  });

  it('AK-20.2 (Fall B): löscht 09:15–09:45', () => {
    const other = entry('09:15', '09:45');
    const { correction, changes } = correct(other);

    expect(correction).toBeInstanceOf(DeleteCorrection);
    expect(correction.describe()).toBe('09:15–09:45 wird gelöscht');
    expect(changes.removed).toEqual([other]);
    expect(changes.updated).toEqual([]);
  });

  it('Fall B: gleicher Beginn und gleiches Ende wie die bearbeitete Zeit ergeben Fall B, nie Fall D', () => {
    expect(correct(entry('09:00', '10:00')).correction).toBeInstanceOf(DeleteCorrection);
    expect(correct(entry('09:00', '09:30')).correction).toBeInstanceOf(DeleteCorrection);
    expect(correct(entry('09:30', '10:00')).correction).toBeInstanceOf(DeleteCorrection);
  });

  it('AK-20.8 (Fall B): löscht die laufende Zeit seit 09:30 um 09:45', () => {
    const running = entry('09:30');
    const { correction, changes } = correct(running, { now: at('09:45') });

    expect(correction).toBeInstanceOf(DeleteCorrection);
    expect(correction.describe()).toBe('09:30–läuft wird gelöscht');
    expect(changes.removed).toEqual([running]);
  });

  it('AK-20.3 (Fall C): 09:30–11:00 beginnt neu um 10:00', () => {
    const other = entry('09:30', '11:00');
    const { correction, changes } = correct(other);

    expect(correction).toBeInstanceOf(MoveStartCorrection);
    expect(correction.describe()).toBe('09:30–11:00 beginnt neu um 10:00');
    expect(changes.updated[0].id).toBe(other.id);
    expect(times(changes.updated[0])).toEqual([at('10:00'), at('11:00')]);
  });

  it('Fall C: gleicher Beginn wie die bearbeitete Zeit und späteres Ende ergibt Fall C', () => {
    expect(correct(entry('09:00', '11:00')).correction).toBeInstanceOf(MoveStartCorrection);
  });

  it('FR-29 (Fall C): eine laufende Zeit beginnt neu um 10:00 und läuft weiter', () => {
    const { correction, changes } = correct(entry('09:30'), { now: at('10:30') });

    expect(correction).toBeInstanceOf(MoveStartCorrection);
    expect(correction.describe()).toBe('09:30–läuft beginnt neu um 10:00');
    expect(changes.updated[0].range.start).toEqual(at('10:00'));
    expect(changes.updated[0].isOpen()).toBe(true);
  });

  it('AK-20.4 (Fall D): teilt 08:00–12:00 in 08:00–09:00 und 10:00–12:00', () => {
    const other = entry('08:00', '12:00');
    const { correction } = correct(other);

    expect(correction).toBeInstanceOf(SplitCorrection);
    expect(correction.describe()).toBe('08:00–12:00 wird aufgeteilt in 08:00–09:00 und 10:00–12:00');
  });

  it('AK-21.5 (Fall D): der erste Teil bleibt der Eintrag, der zweite ist neu mit Projekt und Beschreibung', () => {
    const other = entry('08:00', '12:00', { projectId: 4, description: 'Umsetzung' });
    const { changes } = correct(other);

    const [first] = changes.updated;
    const [second] = changes.added;
    expect(first.id).toBe(other.id);
    expect(times(first)).toEqual([at('08:00'), at('09:00')]);
    expect(second.id).toBeNull();
    expect(times(second)).toEqual([at('10:00'), at('12:00')]);
    expect([second.projectId, second.description]).toEqual([4, 'Umsetzung']);
  });

  it('FR-24 / NFR-08: zeigt das Datum TT.MM.JJJJ, wenn eine Zeit nicht am Tag der bearbeiteten Zeit liegt', () => {
    const edited = Span.of(range('00:30', '01:30'));
    const { correction } = correct(entry('22.11. 22:00', '01:00'), { edited });
    expect(correction.describe()).toBe('22.11.2026 22:00–23.11.2026 01:00 wird auf 22.11.2026 22:00–23.11.2026 00:30 gekürzt');
  });

  it('FR-24 / NFR-08: zeigt das Datum auch, wenn die bearbeitete Zeit über Mitternacht geht', () => {
    const edited = Span.of(range('22:00', '24.11. 02:00'));
    const { correction } = correct(entry('24.11. 01:00', '24.11. 03:00'), { edited });
    expect(correction.describe()).toBe('24.11.2026 01:00–24.11.2026 03:00 beginnt neu um 24.11.2026 02:00');
  });

  it('FR-26: kürzt über die Umstellung auf Sommerzeit und zeigt die Ortszeit', () => {
    // 29.03.2026: Um 02:00 springt die Uhr auf 03:00. 01:30–03:30 dauert darum nur 60 Minuten.
    const edited = Span.of(new TimeRange(new Date('2026-03-29T00:30Z'), new Date('2026-03-29T01:30Z')));
    const other = new TimeEntry({
      id: 9, userId: 1, projectId: 1, description: 'Umsetzung',
      range: new TimeRange(new Date('2026-03-29T00:00Z'), new Date('2026-03-29T01:15Z')),
    });
    const { correction, changes } = correct(other, { edited });

    expect(correction.describe()).toBe('01:00–03:15 wird auf 01:00–01:30 gekürzt');
    expect(changes.updated[0].range.durationMinutes()).toBe(30);
  });

  it('AK-21.4: der Fingerabdruck nennt Art, Eintrag und ursprüngliche Zeit', () => {
    const other = entry('08:00', '09:30', { id: 5 });
    expect(correct(other).correction.fingerprint())
      .toBe(`trimEnd:5:${at('08:00').toISOString()}/${at('09:30').toISOString()}`);
    expect(correct(entry('09:30', null, { id: 6 }), { now: at('09:45') }).correction.fingerprint())
      .toBe(`delete:6:${at('09:30').toISOString()}/open`);
  });
});

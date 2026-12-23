import { describe, expect, it } from 'vitest';
import { CorrectionProposal } from '../../../src/domain/overlaps/CorrectionProposal.js';
import { BusinessRuleError } from '../../../src/domain/errors/BusinessRuleError.js';
import { captureError } from '../../support/captureError.js';
import { FixedClock } from '../../support/FixedClock.js';
import { at, entry } from './overlapFixtures.js';

const WEBSITE = 1;
const SHOP = 2;
const CLOSED_PROJECT = 3;

/** Die bearbeitete Zeit ist in allen Kriterien 09:00–10:00 am 23.11.2026 (L2, US-20). */
const edited = (fields = {}) => entry('09:00', '10:00', { id: null, ...fields });

function propose(others, { editedEntry = edited(), now = '18:00', closedProjectIds = [] } = {}) {
  const clock = new FixedClock(at(now));
  return CorrectionProposal.create({ edited: editedEntry, others, now: clock.now(), closedProjectIds });
}

const times = (timeEntry) => [timeEntry.range.start, timeEntry.range.end];

describe('CorrectionProposal (#62)', () => {
  it('AK-20.1 (Fall A): schlägt das Kürzen vor', () => {
    expect(propose([entry('08:00', '09:30')]).descriptions()).toEqual(['08:00–09:30 wird auf 08:00–09:00 gekürzt']);
  });

  it('AK-20.2 (Fall B): schlägt das Löschen vor', () => {
    expect(propose([entry('09:15', '09:45')]).descriptions()).toEqual(['09:15–09:45 wird gelöscht']);
  });

  it('AK-20.3 (Fall C): schlägt einen neuen Beginn vor', () => {
    expect(propose([entry('09:30', '11:00')]).descriptions()).toEqual(['09:30–11:00 beginnt neu um 10:00']);
  });

  it('AK-20.4 (Fall D): schlägt das Aufteilen vor', () => {
    expect(propose([entry('08:00', '12:00')]).descriptions())
      .toEqual(['08:00–12:00 wird aufgeteilt in 08:00–09:00 und 10:00–12:00']);
  });

  it('AK-20.5 / FR-28: berührende Einträge ergeben keinen Vorschlag', () => {
    const proposal = propose([entry('08:00', '09:00'), entry('10:00', '11:00')]);
    expect(proposal.isEmpty()).toBe(true);
    expect(proposal.descriptions()).toEqual([]);
    expect(proposal.fingerprint()).toBe('');
  });

  it('AK-20.6: enthält beide Korrekturen, nach Beginn sortiert', () => {
    const proposal = propose([entry('09:45', '10:30'), entry('08:00', '09:30')]);
    expect(proposal.descriptions()).toEqual([
      '08:00–09:30 wird auf 08:00–09:00 gekürzt',
      '09:45–10:30 beginnt neu um 10:00',
    ]);
  });

  it('AK-20.7 / FR-30: behandelt einen Eintrag eines anderen Projekts gleich', () => {
    const proposal = propose([entry('08:00', '09:30', { projectId: SHOP })], { editedEntry: edited({ projectId: WEBSITE }) });
    expect(proposal.descriptions()).toEqual(['08:00–09:30 wird auf 08:00–09:00 gekürzt']);
  });

  it('AK-20.8 / FR-29: behandelt die laufende Zeit seit 09:30 um 09:45 als 09:30–09:45 (Fall B)', () => {
    const proposal = propose([entry('09:30')], { now: '09:45' });
    expect(proposal.descriptions()).toEqual(['09:30–läuft wird gelöscht']);
  });

  it('AK-20.9 / NFR-06: Einträge eines anderen Benutzers haben keinen Einfluss', () => {
    expect(propose([entry('08:00', '09:30', { userId: 2 })]).isEmpty()).toBe(true);
  });

  it('AK-20.10 / FR-22: lehnt ab, wenn eine Zeit seit 08:00 läuft, ohne Korrekturvorschlag', () => {
    const error = captureError(() => propose([entry('08:00')], { now: '10:30' }));
    expect(error).toBeInstanceOf(BusinessRuleError);
    expect(error.message).toBe('Es läuft eine Zeit seit 08:00. Ein Eintrag darf nicht später beginnen');
  });

  it('FR-22: erlaubt einen Eintrag vor der laufenden Zeit (wie AK-16.7)', () => {
    const proposal = propose([entry('08:00')], { editedEntry: entry('06:00', '07:30', { id: null }), now: '10:30' });
    expect(proposal.isEmpty()).toBe(true);
  });

  it('FR-22: erlaubt den gleichen Beginn wie die laufende Zeit', () => {
    const proposal = propose([entry('09:00')], { now: '09:45' });
    expect(proposal.descriptions()).toEqual(['09:00–läuft wird gelöscht']);
  });

  it('AK-20.11 (Grenzfall): 08:00–10:00 gilt als Fall A', () => {
    expect(propose([entry('08:00', '10:00')]).descriptions()).toEqual(['08:00–10:00 wird auf 08:00–09:00 gekürzt']);
  });

  it('FR-31: prüft einen bestehenden Eintrag nicht gegen sich selbst', () => {
    const stored = entry('08:30', '09:30', { id: 42 });
    const changed = stored.copyWithRange(edited().range);
    expect(propose([stored], { editedEntry: changed }).isEmpty()).toBe(true);
  });

  it('FR-29: eine laufende bearbeitete Zeit gilt bis jetzt', () => {
    const running = entry('09:00', null, { id: 42 });
    const proposal = propose([entry('08:00', '09:30'), entry('09:15', '09:45')], { editedEntry: running, now: '10:00' });
    expect(proposal.descriptions()).toEqual(['08:00–09:30 wird auf 08:00–09:00 gekürzt', '09:15–09:45 wird gelöscht']);
  });

  it.each([
    ['Fall C', '09:30', '11:00', '09:30–11:00'],
    ['Fall C mit gleichem Beginn', '09:00', '11:00', '09:00–11:00'],
    ['Fall D', '08:00', '12:00', '08:00–12:00'],
    ['ohne Überschneidung, erst später', '14:00', '15:00', '14:00–15:00'],
    ['erst am nächsten Tag', '24.11. 07:00', '24.11. 12:00', '24.11.2026 07:00–24.11.2026 12:00'],
  ])('FR-22 / A-21: lehnt eine laufende bearbeitete Zeit ab und nennt den Eintrag, der in der Zukunft endet (%s)', (_, from, to, text) => {
    const running = entry('09:00', null, { id: 42 });
    const error = captureError(() => propose([entry(from, to)], { editedEntry: running, now: '10:00' }));
    expect(error).toBeInstanceOf(BusinessRuleError);
    expect(error.message).toBe(`Die Zeit braucht ein Ende, weil der Eintrag ${text} in der Zukunft endet.`);
  });

  it('FR-22 / A-21: nennt bei mehreren Einträgen in der Zukunft den frühesten und keinen vergangenen', () => {
    const others = [entry('16:00', '17:00'), entry('07:00', '08:00'), entry('14:00', '15:00')];
    const error = captureError(() => propose(others, { editedEntry: entry('09:00', null, { id: 42 }), now: '10:00' }));
    expect(error.message).toBe('Die Zeit braucht ein Ende, weil der Eintrag 14:00–15:00 in der Zukunft endet.');
  });

  it.each(['08:00', '09:00', '09:30'])('A-21 / FR-20: lehnt eine zweite laufende Zeit ab, wenn schon eine seit %s läuft', (since) => {
    const secondOpen = entry('09:00', null, { id: null });
    const error = captureError(() => propose([entry(since)], { editedEntry: secondOpen, now: '10:00' }));
    expect(error).toBeInstanceOf(BusinessRuleError);
    expect(error.message).toBe('Bitte zuerst die laufende Zeit stoppen');
  });

  it('FR-22: erlaubt spätere Einträge, wenn die bearbeitete Zeit ein Ende hat', () => {
    const stopped = entry('09:00', '10:00', { id: 42 });
    expect(propose([entry('14:00', '15:00')], { editedEntry: stopped }).isEmpty()).toBe(true);
  });

  it('FR-19 / FR-28: eine laufende Zeit aus dieser Minute darf an einen Eintrag anschliessen, der jetzt endet', () => {
    const running = entry('09:30', null, { id: 42 });
    expect(propose([entry('09:15', '09:30')], { editedEntry: running, now: '09:30' }).isEmpty()).toBe(true);
  });

  it.each(['10:00', '10:01'])('AK-20.8 / FR-29: löscht um %s eine laufende Zeit seit 10:00, wenn ich 09:00–12:00 speichere', (now) => {
    const editedEntry = entry('09:00', '12:00', { id: null });
    const proposal = propose([entry('10:00')], { editedEntry, now });
    expect(proposal.descriptions()).toEqual(['10:00–läuft wird gelöscht']);
  });

  it('FR-28 / FR-29: 09:00–10:00 berührt eine laufende Zeit, die um 10:00 beginnt', () => {
    const editedEntry = entry('09:00', '10:00', { id: null });
    expect(propose([entry('10:00')], { editedEntry, now: '10:00' }).isEmpty()).toBe(true);
  });

  it.each(['09:59', '10:00'])('A-21 / FR-22: lehnt eine laufende Zeit ab %s um 10:00 neben 08:00–12:00 ab', (from) => {
    const running = entry(from, null, { id: null });
    const error = captureError(() => propose([entry('08:00', '12:00')], { editedEntry: running, now: '10:00' }));
    expect(error).toBeInstanceOf(BusinessRuleError);
    expect(error.message).toBe('Die Zeit braucht ein Ende, weil der Eintrag 08:00–12:00 in der Zukunft endet.');
  });

  it('FR-24 / NFR-08: prüft auch über Mitternacht', () => {
    const night = entry('22:00', '24.11. 02:00', { id: null });
    const proposal = propose([entry('24.11. 01:00', '24.11. 03:00')], { editedEntry: night, now: '24.11. 18:00' });
    expect(proposal.descriptions()).toEqual(['24.11.2026 01:00–24.11.2026 03:00 beginnt neu um 24.11.2026 02:00']);
  });

  it('AK-22.1 / AK-22.2 / FR-34: lehnt ab und nennt den Eintrag des abgeschlossenen Projekts', () => {
    const others = [entry('08:00', '09:30', { projectId: CLOSED_PROJECT }), entry('09:45', '10:30')];
    const error = captureError(() => propose(others, { closedProjectIds: [CLOSED_PROJECT] }));
    expect(error).toBeInstanceOf(BusinessRuleError);
    expect(error.message).toBe('Der Eintrag 08:00–09:30 gehört zu einem abgeschlossenen Projekt und lässt sich nicht ändern.');
  });

  it('FR-34: ein abgeschlossenes Projekt ohne Überschneidung stört nicht', () => {
    const others = [entry('07:00', '08:00', { projectId: CLOSED_PROJECT })];
    expect(propose(others, { closedProjectIds: [CLOSED_PROJECT] }).isEmpty()).toBe(true);
  });

  it('AK-21.1 / FR-33: der Änderungssatz enthält die bearbeitete Zeit und beide Kürzungen', () => {
    const first = entry('08:00', '09:30');
    const second = entry('09:45', '10:30');
    const editedEntry = edited();
    const changes = propose([first, second], { editedEntry }).toChangeSet();

    expect(changes.edited).toBe(editedEntry);
    expect(changes.added).toEqual([]);
    expect(changes.updated.map((e) => e.id)).toEqual([first.id, second.id]);
    expect(changes.updated.map(times)).toEqual([[at('08:00'), at('09:00')], [at('10:00'), at('10:30')]]);
    expect(changes.removed).toEqual([]);
  });

  it('AK-21.2 / FR-32: ein Vorschlag ändert nichts, solange er nicht bestätigt ist', () => {
    const first = entry('08:00', '09:30');
    propose([first]);
    expect(times(first)).toEqual([at('08:00'), at('09:30')]);
  });

  it('AK-21.4: erkennt, dass sich ein anderer Eintrag seit dem Vorschlag geändert hat', () => {
    const before = entry('08:00', '09:30', { id: 5 });
    const confirmed = propose([before]).fingerprint();
    const after = before.copyWithRange(entry('08:00', '09:45').range);

    expect(propose([before]).matches(confirmed)).toBe(true);
    expect(propose([after]).matches(confirmed)).toBe(false);
    expect(propose([before, entry('09:15', '09:30')]).matches(confirmed)).toBe(false);
  });

  it.each([
    ['Beginn', '08:30', '12:30'],
    ['Ende', '12:00', '16:30'],
    ['Ende, neu laufend', '12:00', null],
  ])('FR-32: der Fingerabdruck gilt nur für die bestätigte bearbeitete Zeit (%s geändert)', (_, from, to) => {
    const other = entry('08:00', '12:15', { id: 5 });
    const confirmed = propose([other], { editedEntry: entry('12:00', '12:30', { id: 42 }) }).fingerprint();
    const changed = propose([other], { editedEntry: entry(from, to, { id: 42 }) });
    expect(changed.isEmpty()).toBe(false);
    expect(changed.matches(confirmed)).toBe(false);
  });

  it('AK-21.4: erkennt, dass eine laufende Zeit inzwischen in einen anderen Fall gerutscht ist', () => {
    const running = entry('09:30', null, { id: 6 });
    const confirmed = propose([running], { now: '09:45' }).fingerprint();
    expect(propose([running], { now: '10:15' }).matches(confirmed)).toBe(false);
  });

  it('AK-21.5: teilt 08:00–12:00 "Website"/"Umsetzung" und behält Projekt und Beschreibung', () => {
    const long = entry('08:00', '12:00', { id: 8, projectId: WEBSITE, description: 'Umsetzung' });
    const editedEntry = edited({ projectId: SHOP, description: 'Besprechung' });
    const changes = propose([long], { editedEntry }).toChangeSet();

    const all = [...changes.updated, changes.edited, ...changes.added].sort((a, b) => a.range.start - b.range.start);
    expect(all.map(times)).toEqual([
      [at('08:00'), at('09:00')], [at('09:00'), at('10:00')], [at('10:00'), at('12:00')],
    ]);
    expect([all[0].projectId, all[0].description, all[0].id]).toEqual([WEBSITE, 'Umsetzung', 8]);
    expect([all[1].projectId, all[1].description]).toEqual([SHOP, 'Besprechung']);
    expect([all[2].projectId, all[2].description, all[2].id]).toEqual([WEBSITE, 'Umsetzung', null]);
  });

  it('AK-20.5: ohne Überschneidung enthält der Änderungssatz nur die bearbeitete Zeit', () => {
    const editedEntry = edited({ id: 42 });
    const changes = propose([], { editedEntry }).toChangeSet();
    expect(changes.edited).toBe(editedEntry);
    expect([changes.updated, changes.removed, changes.added]).toEqual([[], [], []]);
  });

  it('verlangt die aktuelle Zeit', () => {
    expect(() => CorrectionProposal.create({ edited: edited(), others: [] })).toThrow(TypeError);
  });

  it('gibt die Korrekturen nur als Kopie heraus', () => {
    const proposal = propose([entry('08:00', '09:30')]);
    proposal.actions.pop();
    expect(proposal.actions).toHaveLength(1);
  });
});

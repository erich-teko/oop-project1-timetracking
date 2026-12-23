import { describe, expect, it } from 'vitest';
import { Span } from '../../../src/domain/overlaps/Span.js';
import { at, range } from './overlapFixtures.js';

function span(from, to, now) {
  if (now === undefined) return Span.of(range(from, to));
  return Span.of(range(from, to), at(now));
}
const edited = span('09:00', '10:00');

describe('Span (#62)', () => {
  it('FR-27: erkennt eine Überschneidung in beide Richtungen', () => {
    expect(span('08:00', '09:30').overlaps(edited)).toBe(true);
    expect(edited.overlaps(span('08:00', '09:30'))).toBe(true);
    expect(span('08:00', '12:00').overlaps(edited)).toBe(true);
  });

  it('FR-28 / AK-20.5: Berühren ist keine Überschneidung', () => {
    expect(span('08:00', '09:00').overlaps(edited)).toBe(false);
    expect(span('10:00', '11:00').overlaps(edited)).toBe(false);
  });

  it('FR-29: ein offener Eintrag läuft bis jetzt', () => {
    const running = span('09:30', null, '09:45');
    expect(running.end).toEqual(at('09:45'));
    expect(running.overlaps(edited)).toBe(true);
    expect(span('10:00', null, '10:30').overlaps(edited)).toBe(false);
  });

  it('FR-29: eine laufende Zeit aus dieser Minute zählt als eine Minute lang', () => {
    const justStarted = span('09:30', null, '09:30');
    expect(justStarted.end).toEqual(at('09:31'));
    expect(justStarted.overlaps(edited)).toBe(true);
    expect(edited.overlaps(justStarted)).toBe(true);
  });

  it('FR-28 / FR-29: eine laufende Zeit aus dieser Minute darf die andere Zeit berühren', () => {
    expect(span('10:00', null, '10:00').overlaps(edited)).toBe(false);
  });

  it('beschreibt die Lage zur bearbeiteten Zeit', () => {
    expect(span('08:00', '10:00').startsBefore(edited)).toBe(true);
    expect(span('09:00', '10:00').startsBefore(edited)).toBe(false);
    expect(span('09:00', '10:00').endsAfter(edited)).toBe(false);
    expect(span('09:30', '10:01').endsAfter(edited)).toBe(true);
  });

  it('ist unveränderlich', () => {
    const value = span('08:00', '09:30');
    value.start.setHours(0);
    expect(value.start).toEqual(at('08:00'));
    expect(Object.isFrozen(value)).toBe(true);
  });
});

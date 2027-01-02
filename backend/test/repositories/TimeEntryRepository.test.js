import { describe, expect, it } from 'vitest';
import { TimeEntryRepository } from '../../src/repositories/TimeEntryRepository.js';

const ABSTRACT_METHODS = [
  'findById', 'list', 'listStartingBetweenOrOpen', 'findOpen', 'hasOpenEntry',
  'add', 'stopOpen', 'update', 'applyChanges', 'remove',
];

// Unterklasse, die keine der abstrakten Methoden umsetzt.
class IncompleteTimeEntryRepository extends TimeEntryRepository {}

describe('TimeEntryRepository', () => {
  it('lässt sich nicht direkt erzeugen, weil es abstrakt ist', () => {
    expect(() => new TimeEntryRepository()).toThrow('TimeEntryRepository ist abstrakt.');
  });

  it.each(ABSTRACT_METHODS)('verlangt, dass eine Unterklasse %s() umsetzt', async (method) => {
    const repository = new IncompleteTimeEntryRepository();

    await expect(repository[method]()).rejects.toThrow(`IncompleteTimeEntryRepository muss ${method}() umsetzen.`);
  });
});

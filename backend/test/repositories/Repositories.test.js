import { describe, expect, it } from 'vitest';
import { Repositories } from '../../src/repositories/Repositories.js';

// Unterklasse, die keine der abstrakten Methoden umsetzt.
class IncompleteRepositories extends Repositories {}

describe('Repositories', () => {
  it('lässt sich nicht direkt erzeugen, weil es abstrakt ist', () => {
    expect(() => new Repositories()).toThrow(TypeError);
  });

  it('verlangt, dass eine Unterklasse users umsetzt', () => {
    expect(() => new IncompleteRepositories().users).toThrow('IncompleteRepositories muss users umsetzen.');
  });

  it('verlangt, dass eine Unterklasse customers umsetzt', () => {
    expect(() => new IncompleteRepositories().customers).toThrow('IncompleteRepositories muss customers umsetzen.');
  });

  it('verlangt, dass eine Unterklasse isAvailable() umsetzt', async () => {
    await expect(new IncompleteRepositories().isAvailable()).rejects.toThrow(
      'IncompleteRepositories muss isAvailable() umsetzen.',
    );
  });

  it('verlangt, dass eine Unterklasse projects umsetzt', () => {
    expect(() => new IncompleteRepositories().projects).toThrow(
      'IncompleteRepositories muss projects umsetzen.',
    );
  });

  it('verlangt, dass eine Unterklasse users umsetzt', () => {
    expect(() => new IncompleteRepositories().users).toThrow(
      'IncompleteRepositories muss users umsetzen.',
    );
  });

  it('verlangt, dass eine Unterklasse customers umsetzt', () => {
    expect(() => new IncompleteRepositories().customers).toThrow(
      'IncompleteRepositories muss customers umsetzen.',
    );
  });

  it('verlangt, dass eine Unterklasse timeEntries umsetzt', () => {
    expect(() => new IncompleteRepositories().timeEntries).toThrow(
      'IncompleteRepositories muss timeEntries umsetzen.',
    );
  });

  it('verlangt, dass eine Unterklasse close() umsetzt', async () => {
    await expect(new IncompleteRepositories().close()).rejects.toThrow('IncompleteRepositories muss close() umsetzen.');
  });
});

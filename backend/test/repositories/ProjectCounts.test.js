import { describe, expect, it } from 'vitest';
import { ProjectCounts } from '../../src/repositories/ProjectCounts.js';

// Unterklasse, die byCustomer() nicht umsetzt.
class IncompleteProjectCounts extends ProjectCounts {}

describe('ProjectCounts', () => {
  it('lässt sich nicht direkt erzeugen, weil es abstrakt ist', () => {
    expect(() => new ProjectCounts()).toThrow(TypeError);
  });

  it('verlangt, dass eine Unterklasse byCustomer() umsetzt', async () => {
    await expect(new IncompleteProjectCounts().byCustomer(1)).rejects.toThrow(
      'IncompleteProjectCounts muss byCustomer() umsetzen.',
    );
  });
});

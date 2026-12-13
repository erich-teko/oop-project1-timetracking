import { describe, expect, it } from 'vitest';
import { ProjectCounts } from '../../src/repositories/ProjectCounts.js';
import { EmptyProjectCounts } from '../../src/repositories/EmptyProjectCounts.js';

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

describe('EmptyProjectCounts', () => {
  it('ist eine ProjectCounts-Umsetzung', () => {
    expect(new EmptyProjectCounts()).toBeInstanceOf(ProjectCounts);
  });

  it('AK-08.1: meldet bis zu den Projekten aus #60 für keinen Kunden ein Projekt', async () => {
    const counts = await new EmptyProjectCounts().byCustomer(1);

    expect(counts).toBeInstanceOf(Map);
    expect(counts.size).toBe(0);
  });
});

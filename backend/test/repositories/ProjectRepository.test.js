import { describe, expect, it } from 'vitest';
import { ProjectCounts } from '../../src/repositories/ProjectCounts.js';
import { ProjectRepository } from '../../src/repositories/ProjectRepository.js';

// Unterklasse, die keine der abstrakten Methoden umsetzt.
class IncompleteProjectRepository extends ProjectRepository {}

describe('ProjectRepository', () => {
  it('lässt sich nicht direkt erzeugen, weil es abstrakt ist', () => {
    expect(() => new ProjectRepository()).toThrow('ProjectRepository ist abstrakt.');
  });

  it('ist überall einsetzbar, wo ProjectCounts erwartet wird', () => {
    expect(new IncompleteProjectRepository()).toBeInstanceOf(ProjectCounts);
  });

  it.each(['findById', 'list', 'add', 'update', 'close', 'byCustomer'])(
    'verlangt, dass eine Unterklasse %s() umsetzt',
    async (method) => {
      const repository = new IncompleteProjectRepository();

      await expect(repository[method]()).rejects.toThrow(`IncompleteProjectRepository muss ${method}() umsetzen.`);
    },
  );
});

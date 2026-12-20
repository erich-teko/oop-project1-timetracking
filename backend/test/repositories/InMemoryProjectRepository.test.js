import { describe, expect, it } from 'vitest';
import { BusinessRuleError } from '../../src/domain/errors/BusinessRuleError.js';
import { Project } from '../../src/domain/projects/Project.js';
import { InMemoryProjectRepository } from '../../src/repositories/projects/InMemoryProjectRepository.js';

describe('InMemoryProjectRepository', () => {
  it('#60 / FR-15: serialisiert den Projektabschluss und die Projektbearbeitung', async () => {
    let releaseOpenEntryCheck;
    let signalOpenEntryCheckStarted;
    const openEntryCheckStarted = new Promise((resolve) => {
      signalOpenEntryCheckStarted = resolve;
    });
    const openEntryCheck = new Promise((resolve) => {
      releaseOpenEntryCheck = resolve;
    });
    const repository = new InMemoryProjectRepository({
      findCustomer: async () => ({}),
      hasOpenEntry: async () => {
        signalOpenEntryCheckStarted();
        await openEntryCheck;
        return false;
      },
    });
    const project = await repository.add(new Project({
      userId: 1,
      customerId: 1,
      name: 'Projekt',
      targetHours: 10,
    }));

    const closePromise = repository.close(project);
    await openEntryCheckStarted;
    const updatePromise = repository.update(new Project({
      id: project.id,
      userId: project.userId,
      customerId: project.customerId,
      name: 'Bearbeitetes Projekt',
      targetHours: 20,
    }));
    releaseOpenEntryCheck();

    await expect(closePromise).resolves.toMatchObject({ status: 'CLOSED' });
    await expect(updatePromise).rejects.toBeInstanceOf(BusinessRuleError);
    await expect(repository.findById(project.userId, project.id))
      .resolves.toMatchObject({ name: 'Projekt', targetHours: 10, status: 'CLOSED' });
  });
});

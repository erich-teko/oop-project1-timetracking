import { Project } from '../../../domain/projects/Project.js';

export class ProjectMapper {
  toDomain(row) {
    return new Project(row);
  }

  toPersistence(project) {
    return {
      userId: project.userId,
      customerId: project.customerId,
      name: project.name,
      description: project.description,
      targetHours: project.targetHours,
      status: project.status,
    };
  }
}

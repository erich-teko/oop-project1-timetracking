import { Router } from 'express';
import { ValidationError } from '../../domain/errors/ValidationError.js';

/**
 * Geschützte Endpunkte für Projekte (US-10 bis US-13).
 *
 * | Methode | Adresse | Wirkung |
 * |---|---|---|
 * | GET | / | Projekte des Benutzers mit Budget auflisten |
 * | POST | / | Projekt erfassen |
 * | PUT | /:id | Projekt vollständig bearbeiten |
 * | POST | /:id/close | Projekt abschliessen |
 *
 * @param {{
 *   projectService: import('../../services/ProjectService.js').ProjectService,
 *   projectOverviewService: import('../../services/ProjectOverviewService.js').ProjectOverviewService,
 * }} dependencies
 */
export function createProjectsRouter({ projectService, projectOverviewService }) {
  const router = Router();

  router.get('/', async (req, res) => {
    const rows = await projectOverviewService.list(req.userId, { activeOnly: req.query.active === 'true' });
    res.json(rows.map(({ project, budget }) => ({
      ...toResponse(project),
      actualMinutes: budget.actualMinutes,
      budgetPercent: budget.budgetPercent,
      isOverBudget: budget.isOverBudget,
    })));
  });

  router.post('/', async (req, res) => {
    const project = await projectService.create(req.userId, requestBody(req));
    res.status(201).json(toResponse(project));
  });

  router.put('/:id', async (req, res) => {
    const project = await projectService.update(req.userId, projectId(req), requestBody(req));
    res.json(toResponse(project));
  });

  router.post('/:id/close', async (req, res) => {
    const project = await projectService.close(req.userId, projectId(req));
    res.json(toResponse(project));
  });

  return router;
}

function projectId(req) {
  const { id } = req.params;
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(Number(id)) || Number(id) < 1) {
    throw new ValidationError('Bitte eine gültige Projekt-ID angeben.', { field: 'id' });
  }
  return Number(id);
}

function requestBody(req) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    throw new ValidationError('Bitte gültige Projektdaten angeben.');
  }
  return req.body;
}

function toResponse({ id, customerId, name, description, targetHours, status }) {
  return { id, customerId, name, description, targetHours, status };
}

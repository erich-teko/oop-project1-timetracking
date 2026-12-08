import { Router } from 'express';
import { ValidationError } from '../../domain/errors/ValidationError.js';

export function createProjectsRouter({ service }) {
  const router = Router();

  router.get('/', async (req, res) => {
    const projects = await service.list(req.userId, { activeOnly: req.query.active === 'true' });
    res.json(projects.map(toResponse));
  });

  router.get('/customer-options', async (req, res) => {
    res.json(await service.listCustomers(req.userId));
  });

  router.post('/', async (req, res) => {
    const project = await service.create(req.userId, requestBody(req));
    res.status(201).json(toResponse(project));
  });

  router.patch('/:id', async (req, res) => {
    const project = await service.update(req.userId, projectId(req), requestBody(req));
    res.json(toResponse(project));
  });

  router.post('/:id/close', async (req, res) => {
    const project = await service.close(req.userId, projectId(req));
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

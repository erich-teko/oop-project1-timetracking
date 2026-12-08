import express from 'express';
import { SystemClock } from './domain/clock/SystemClock.js';
import { InMemoryRepositories } from './repositories/InMemoryRepositories.js';
import { createJsonBodyParser } from './api/middleware/jsonBodyParser.js';
import { createDemoUserMiddleware } from './api/middleware/demoUser.js';
import { notFoundHandler } from './api/middleware/notFoundHandler.js';
import { createErrorHandler } from './api/middleware/errorHandler.js';
import { createHealthRouter } from './api/routes/healthRouter.js';
import { ProjectService } from './services/ProjectService.js';
import { DemoProjectCustomers } from './repositories/projects/DemoProjectCustomers.js';
import { createProjectsRouter } from './api/routes/projectsRouter.js';
import { createInfoRouter } from './api/routes/infoRouter.js';
import packageJson from '../package.json' with { type: 'json' };

/** ID des Demo-Benutzers aus den Seed-Daten (prisma/seed/demoData.js). Entfällt mit dem Login aus #64. */
const DEMO_USER_ID = 1;

/** Name des Backends auf der Infoseite. */
const APP_NAME = 'Auftragszeiterfassung für Freelancer – Backend';

/** Adressen auf der Infoseite. Neue Routen kommen hier dazu. */
const ENDPOINTS = {
  info: '/api',
  health: '/api/health',
};

/**
 * Composition Root: Hier werden alle Objekte erzeugt und verbunden.
 * Klassen erzeugen ihre Abhängigkeiten nie selbst (AGENTS.md, Kapitel 3).
 *
 * Tests ersetzen einzelne Abhängigkeiten, zum Beispiel die Clock durch eine feste Zeit.
 *
 * Die Datenablage wählt der Aufrufer: server.js übergibt die Datenbank (PrismaRepositories).
 * Ohne Angabe arbeitet die App im Speicher. So brauchen Tests keine Datenbank (NFR-11).
 * Achtung: Im Speicher gehen alle Daten beim Beenden verloren. Darum gibt server.js die Datenbank immer mit.
 * Services erhalten später nur ihr eigenes Repository, zum Beispiel `repositories.customers`.
 *
 * @param {object} [overrides]
 * @param {import('./domain/clock/Clock.js').Clock} [overrides.clock] Quelle der aktuellen Zeit
 * @param {{ error: Function }} [overrides.logger] Ziel für unerwartete Fehler
 * @param {import('./repositories/Repositories.js').Repositories} [overrides.repositories] Datenablage
 */
export function createApp({ clock = new SystemClock(), logger = console, repositories = new InMemoryRepositories() } = {}) {
  const projectService = new ProjectService({
    projects: repositories.projects,
    customers: new DemoProjectCustomers({ demoUserId: DEMO_USER_ID }),
    timeEntries: repositories.timeEntries,
  });
  const app = express();
  app.disable('x-powered-by');

  app.use(createJsonBodyParser());
  app.use('/api', createDemoUserMiddleware({ userId: DEMO_USER_ID }));

  app.get('/', (req, res) => res.redirect(ENDPOINTS.info));
  app.use('/api/projects', createProjectsRouter({ service: projectService }));
  app.use('/api/health', createHealthRouter({ clock, database: repositories }));
  app.use('/api', createInfoRouter({ name: APP_NAME, version: packageJson.version, endpoints: ENDPOINTS }));

  // Diese beiden stehen immer am Schluss, nach allen Routen.
  app.use(notFoundHandler);
  app.use(createErrorHandler({ logger }));

  return app;
}

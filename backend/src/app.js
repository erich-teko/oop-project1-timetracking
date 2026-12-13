import express from 'express';
import packageJson from '../package.json' with { type: 'json' };
import cookieParser from 'cookie-parser';
import { SystemClock } from './domain/clock/SystemClock.js';
import { InMemoryRepositories } from './repositories/InMemoryRepositories.js';
import { createJsonBodyParser } from './api/middleware/jsonBodyParser.js';
import { notFoundHandler } from './api/middleware/notFoundHandler.js';
import { createErrorHandler } from './api/middleware/errorHandler.js';
import { createHealthRouter } from './api/routes/healthRouter.js';
import { ProjectService } from './services/ProjectService.js';
import { DemoProjectCustomers } from './repositories/projects/DemoProjectCustomers.js';
import { createProjectsRouter } from './api/routes/projectsRouter.js';
import { createInfoRouter } from './api/routes/infoRouter.js';
import { InMemoryUserRepository } from './repositories/InMemoryUserRepository.js';
import { PasswordPolicy } from './domain/user/PasswordPolicy.js';
import { LoginThrottle } from './domain/user/LoginThrottle.js';
import { BcryptPasswordHasher } from './services/security/BcryptPasswordHasher.js';
import { TokenService } from './services/security/TokenService.js';
import { RegistrationService } from './services/RegistrationService.js';
import { LoginService } from './services/LoginService.js';
import { createAuthenticationMiddleware } from './api/middleware/authentication.js';
import { createAuthRouter } from './api/routes/authRouter.js';

/** Name des Backends auf der Infoseite. */
const APP_NAME = 'Auftragszeiterfassung für Freelancer – Backend';

/** Adressen auf der Infoseite. Neue Routen kommen hier dazu. */
const ENDPOINTS = {
  info: '/api',
  health: '/api/health',
  register: '/api/auth/register',
  login: '/api/auth/login',
  logout: '/api/auth/logout',
  me: '/api/auth/me',
  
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
 * @param {string} overrides.tokenSecret Geheimnis für die Sitzungs-Tokens (NFR-05)
 * @param {string[]} overrides.passwordBlocklist gesperrte Passwörter (FR-05)
 * @param {UserRepository} [overrides.userRepository] Ablage der Benutzer
 * @param {PasswordHasher} [overrides.passwordHasher] Erzeugt und prüft Passwort-Hashes
 */
export function createApp({
  tokenSecret,
  passwordBlocklist,
  clock = new SystemClock(),
  logger = console,
  repositories = new InMemoryRepositories(),
  userRepository = new InMemoryUserRepository(), // bis zum Prisma-Repository für Benutzer
  passwordHasher = new BcryptPasswordHasher(),
} = {}) {
  const tokenService = new TokenService({ secret: tokenSecret, clock });
  const registrationService = new RegistrationService({
    userRepository,
    passwordHasher,
    passwordPolicy: new PasswordPolicy({ blocklist: passwordBlocklist }),
  });
  const loginService = new LoginService({
    userRepository,
    passwordHasher,
    loginThrottle: new LoginThrottle({ clock }),
  });
  const authenticate = createAuthenticationMiddleware({ tokenService });
  const projectService = new ProjectService({
    projects: repositories.projects,
    customers: new DemoProjectCustomers({ demoUserId: 1 }),
    timeEntries: repositories.timeEntries,
  });

  const app = express();
  app.disable('x-powered-by');

  app.use(createJsonBodyParser());
  app.use(cookieParser());

  app.get('/', (req, res) => res.redirect(ENDPOINTS.info));
  app.use('/api/projects', authenticate, createProjectsRouter({ service: projectService }));
  app.use('/api/health', createHealthRouter({ clock, database: repositories }));
  app.use('/api/auth', createAuthRouter({ registrationService, loginService, tokenService, authenticate }));
  app.use('/api', createInfoRouter({ name: APP_NAME, version: packageJson.version, endpoints: ENDPOINTS }));

  // Geschützte Router immer mit authenticate einhängen (US-04, NFR-06),
  // zum Beispiel app.use('/api/customers', authenticate, customerRouter).

  // Diese beiden stehen immer am Schluss, nach allen Routen.
  app.use(notFoundHandler);
  app.use(createErrorHandler({ logger }));

  return app;
}

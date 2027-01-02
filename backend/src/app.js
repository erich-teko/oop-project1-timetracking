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
import { ProjectOverviewService } from './services/ProjectOverviewService.js';
import { createProjectsRouter } from './api/routes/projectsRouter.js';
import { createInfoRouter } from './api/routes/infoRouter.js';
import { PasswordPolicy } from './domain/user/PasswordPolicy.js';
import { LoginThrottle } from './domain/user/LoginThrottle.js';
import { BcryptPasswordHasher } from './services/security/BcryptPasswordHasher.js';
import { TokenService } from './services/security/TokenService.js';
import { RegistrationService } from './services/RegistrationService.js';
import { LoginService } from './services/LoginService.js';
import { createAuthenticationMiddleware } from './api/middleware/authentication.js';
import { createAuthRouter } from './api/routes/authRouter.js';
import { CustomerService } from './services/CustomerService.js';
import { createCustomerRouter } from './api/routes/customerRouter.js';
import { DayListService } from './services/DayListService.js';
import { OpenEntryReminderService } from './services/OpenEntryReminderService.js';
import { createTimeEntryRouter } from './api/routes/timeEntryRouter.js';
import { StopwatchService } from './services/StopwatchService.js';
import { createStopwatchRouter } from './api/routes/stopwatchRouter.js';
import { TimeEntryCorrectionService } from './services/TimeEntryCorrectionService.js';
import { TimeEntryService } from './services/TimeEntryService.js';
import { createTimeEntryEditRouter } from './api/routes/timeEntryEditRouter.js';
import { WeekReportService } from './services/WeekReportService.js';
import { ProjectReportService } from './services/ProjectReportService.js';
import { createReportRouter } from './api/routes/reportRouter.js';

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
  customers: '/api/customers',
  projects: '/api/projects',
  timeEntries: '/api/time-entries',
  dayList: '/api/time-entries/day',
  openReminder: '/api/time-entries/open-reminder',
  weekReport: '/api/reports/week',
  projectReport: '/api/reports/project',
  runningEntry: '/api/time-entries/running',
  startEntry: '/api/time-entries/start',
  stopEntry: '/api/time-entries/stop',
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
 * @param {PasswordHasher} [overrides.passwordHasher] Erzeugt und prüft Passwort-Hashes
 */
export function createApp({
  tokenSecret,
  passwordBlocklist,
  clock = new SystemClock(),
  logger = console,
  repositories = new InMemoryRepositories(),
  passwordHasher = new BcryptPasswordHasher(),
} = {}) {
  const userRepository = repositories.users;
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

  const customerService = new CustomerService({
    customerRepository: repositories.customers,
    projectCounts: repositories.projects,
  });
  const projectService = new ProjectService({
    projects: repositories.projects,
    customers: repositories.customers,
  });
  const dayListService = new DayListService({
    timeEntryRepository: repositories.timeEntries,
    projectRepository: repositories.projects,
    customerRepository: repositories.customers,
    clock,
  });
  const projectOverviewService = new ProjectOverviewService({
    projects: repositories.projects,
    timeEntries: repositories.timeEntries,
    clock,
  });
  const openEntryReminderService = new OpenEntryReminderService({
    timeEntryRepository: repositories.timeEntries,
    clock,
  });
  const stopwatchService = new StopwatchService({
    timeEntryRepository: repositories.timeEntries,
    projectRepository: repositories.projects,
    clock,
  });
  const timeEntryService = new TimeEntryService({
    timeEntryRepository: repositories.timeEntries,
    projectRepository: repositories.projects,
    correctionService: new TimeEntryCorrectionService({ timeEntryRepository: repositories.timeEntries, clock }),
  });
  const weekReportService = new WeekReportService({
    timeEntryRepository: repositories.timeEntries,
    projectRepository: repositories.projects,
    customerRepository: repositories.customers,
    clock,
  });
  const projectReportService = new ProjectReportService({
    timeEntryRepository: repositories.timeEntries,
    projectRepository: repositories.projects,
    customerRepository: repositories.customers,
    clock,
  });

  const app = express();
  app.disable('x-powered-by');

  app.use(createJsonBodyParser());
  app.use(cookieParser());

  app.get('/', (req, res) => res.redirect(ENDPOINTS.info));
  app.use(ENDPOINTS.projects, authenticate, createProjectsRouter({ projectService, projectOverviewService }));
  app.use('/api/health', createHealthRouter({ clock, database: repositories }));
  app.use('/api/auth', createAuthRouter({ registrationService, loginService, tokenService, authenticate }));
  app.use('/api/customers', authenticate, createCustomerRouter({ customerService }));
  app.use(
    '/api/time-entries',
    authenticate,
    createTimeEntryRouter({ dayListService, openEntryReminderService }),
    createStopwatchRouter({ stopwatchService }),
    createTimeEntryEditRouter({ timeEntryService }),
  );
  app.use('/api/reports', authenticate, createReportRouter({ weekReportService, projectReportService }));
  app.use('/api', createInfoRouter({ name: APP_NAME, version: packageJson.version, endpoints: ENDPOINTS }));

  // Geschützte Router immer mit authenticate einhängen (US-04, NFR-06), wie oben /api/customers.

  // Diese beiden stehen immer am Schluss, nach allen Routen.
  app.use(notFoundHandler);
  app.use(createErrorHandler({ logger }));

  return app;
}

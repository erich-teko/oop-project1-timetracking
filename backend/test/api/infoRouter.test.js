import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAppForTests } from '../support/createAppForTests.js';
import { startServer } from '../support/startServer.js';
import packageJson from '../../package.json' with { type: 'json' };

describe('Infoseite des Backends', () => {
  let server;

  beforeAll(async () => {
    server = await startServer(createAppForTests());
  });

  afterAll(() => server.close());

  it('GET /api nennt Name, Version und die verfügbaren Adressen', async () => {
    const response = await fetch(`${server.baseUrl}/api`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      name: 'Auftragszeiterfassung für Freelancer – Backend',
      version: packageJson.version,
      endpoints: {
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
      },
    });
  });

  it('GET / leitet auf die Infoseite /api weiter', async () => {
    const response = await fetch(`${server.baseUrl}/`, { redirect: 'manual' });

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('/api');
  });
});

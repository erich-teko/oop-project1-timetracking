import { afterEach, describe, expect, it } from 'vitest';
import express from 'express';
import { createHealthRouter } from '../../src/api/routes/healthRouter.js';
import { FixedClock } from '../support/FixedClock.js';
import { startServer } from '../support/startServer.js';

const NOW = '2026-12-01T10:00:00.000Z';

/** Datenablage mit festem Ergebnis, damit beide Fälle ohne echte Datenbank prüfbar sind. */
function databaseThatIs(available) {
  return { isAvailable: async () => available };
}

describe('GET /api/health', () => {
  let server;

  async function startWith(database) {
    const app = express();
    app.use('/api/health', createHealthRouter({ clock: new FixedClock(NOW), database }));
    server = await startServer(app);
  }

  afterEach(() => server.close());

  it('meldet, dass Backend und Datenbank laufen', async () => {
    await startWith(databaseThatIs(true));

    const response = await fetch(`${server.baseUrl}/api/health`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok', time: NOW, database: 'ok' });
  });

  it('antwortet mit HTTP 503, wenn die Datenbank nicht erreichbar ist', async () => {
    await startWith(databaseThatIs(false));

    const response = await fetch(`${server.baseUrl}/api/health`);

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: 'error', time: NOW, database: 'unavailable' });
  });
});

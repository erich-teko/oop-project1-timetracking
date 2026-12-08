import { Router } from 'express';

const SERVICE_UNAVAILABLE = 503;

/**
 * Einfacher Endpoint, mit dem Frontend und Betrieb prüfen,
 * ob das Backend läuft und die Datenbank erreicht.
 * Die Zeit stammt aus der injizierten Clock.
 *
 * Antwort: `{ status: 'ok' | 'error', time, database: 'ok' | 'unavailable' }`.
 * Ist die Datenbank nicht erreichbar, lautet der Status HTTP 503, ohne technische Details (NFR-03).
 *
 * @param {object} dependencies
 * @param {import('../../domain/clock/Clock.js').Clock} dependencies.clock
 * @param {{ isAvailable(): Promise<boolean> }} dependencies.database Datenablage, z. B. Repositories
 */
export function createHealthRouter({ clock, database }) {
  const router = Router();

  router.get('/', async (req, res) => {
    const time = clock.now().toISOString();

    if (await database.isAvailable()) {
      res.json({ status: 'ok', time, database: 'ok' });
      return;
    }
    res.status(SERVICE_UNAVAILABLE).json({ status: 'error', time, database: 'unavailable' });
  });

  return router;
}

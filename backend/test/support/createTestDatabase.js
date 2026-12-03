import { execFile } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { BACKEND_DIR } from '../../src/config.js';

const runFile = promisify(execFile);
const PRISMA_CLI = createRequire(import.meta.url).resolve('prisma/build/index.js');

/**
 * Legt eine leere SQLite-Datei in einem eigenen temporären Ordner an
 * und spielt alle Migrationen ein, wie auf einem frischen Klon.
 *
 * Nur für Integrationstests der Prisma-Repositories. Unit-Tests nutzen InMemory.
 * Der Aufrufer schliesst zuerst seinen Prisma-Client und ruft danach `remove()` auf.
 * Unter Windows lässt sich eine offene SQLite-Datei nicht löschen.
 *
 * @returns {Promise<{ databaseUrl: string, remove: () => Promise<void> }>}
 */
export async function createTestDatabase() {
  const directory = await mkdtemp(join(tmpdir(), 'zeiterfassung-test-'));
  const databaseUrl = `file:${join(directory, 'test.db')}`;

  const remove = () => rm(directory, { recursive: true, force: true });

  try {
    await runFile(process.execPath, [PRISMA_CLI, 'migrate', 'deploy'], {
      cwd: BACKEND_DIR,
      // CHECKPOINT_DISABLE: Prisma sucht in Tests nicht im Internet nach Updates.
      env: { ...process.env, DATABASE_URL: databaseUrl, CHECKPOINT_DISABLE: '1' },
    });
  } catch (error) {
    await remove();
    throw error;
  }

  return { databaseUrl, remove };
}

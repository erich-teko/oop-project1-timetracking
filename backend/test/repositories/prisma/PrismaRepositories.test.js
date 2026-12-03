import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PrismaRepositories } from '../../../src/repositories/prisma/PrismaRepositories.js';
import { createPrismaClient } from '../../../src/repositories/prisma/createPrismaClient.js';

describe('PrismaRepositories', () => {
  let directory;
  let repositories;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'zeiterfassung-test-'));
  });

  afterEach(async () => {
    await repositories?.close();
    repositories = undefined;
    await rm(directory, { recursive: true, force: true });
  });

  function repositoriesFor(databaseFile) {
    repositories = new PrismaRepositories({ prisma: createPrismaClient({ databaseUrl: `file:${databaseFile}` }) });
    return repositories;
  }

  it('meldet eine fehlende Datei als nicht erreichbar und legt keine leere Datei an', async () => {
    const databaseFile = join(directory, 'fehlt.db');

    expect(await repositoriesFor(databaseFile).isAvailable()).toBe(false);
    expect(existsSync(databaseFile)).toBe(false);
  });

  it('meldet eine Datei in einem fehlenden Ordner als nicht erreichbar', async () => {
    expect(await repositoriesFor(join(directory, 'fehlt', 'test.db')).isAvailable()).toBe(false);
  });

  it('meldet eine Datenbank ohne Migrationen als nicht erreichbar', async () => {
    const databaseFile = join(directory, 'leer.db');
    await writeFile(databaseFile, '');

    expect(await repositoriesFor(databaseFile).isAvailable()).toBe(false);
  });
});

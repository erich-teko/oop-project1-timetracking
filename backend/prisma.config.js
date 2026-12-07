import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'prisma/config';
import { loadDatabaseUrl } from './src/config.js';

/**
 * Einstellungen für die Prisma-CLI (generate, migrate, db seed).
 *
 * Prisma 7 liest die Datei .env nicht selbst. Darum lädt sie diese Datei.
 * Bereits gesetzte Umgebungsvariablen haben Vorrang, zum Beispiel in Tests und in der CI.
 * Die Adresse der Datenbank kommt aus src/config.js, wie beim Server.
 * Nur sie wird gelesen. Ein Fehler in einer anderen Variable stört die CLI nicht.
 */
const ENV_FILE = fileURLToPath(new URL('.env', import.meta.url));

if (existsSync(ENV_FILE)) {
  process.loadEnvFile(ENV_FILE);
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'node --env-file-if-exists=.env prisma/seed.js',
  },
  datasource: {
    url: loadDatabaseUrl(),
  },
});

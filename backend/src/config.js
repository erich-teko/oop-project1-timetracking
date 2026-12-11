import { isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Liest die Einstellungen aus den Umgebungsvariablen.
 * Fehlt eine Variable, gilt der Standardwert für die lokale Entwicklung.
 * Ein ungültiger Wert bricht den Start mit einer klaren Meldung ab.
 *
 * Server, Seed und Prisma-CLI (`prisma.config.js`) lesen die Datenbank hier.
 * So zeigen alle auf dieselbe Datei.
 */
const DEFAULT_PORT = 3000;
const MIN_PORT = 1;
const MAX_PORT = 65535;

const SQLITE_URL_PREFIX = 'file:';
const DEFAULT_DATABASE_URL = 'file:./prisma/dev.db';

/**
 * Absoluter Pfad des Ordners backend.
 * Relative Pfade gelten ab hier. So spielt es keine Rolle, wo der Befehl startet.
 */
export const BACKEND_DIR = fileURLToPath(new URL('..', import.meta.url));

export function loadConfig(env = process.env) {
  return {
    port: parsePort(env.PORT),
    tokenSecret: parseTokenSecret(env.JWT_SECRET),
    databaseUrl: loadDatabaseUrl(env),
  };
}

/**
 * Liest nur die Adresse der Datenbank. Die Prisma-CLI braucht nichts anderes.
 * So bricht ein Fehler bei einer anderen Variable, z. B. PORT, nie `npm install` ab.
 */
export function loadDatabaseUrl(env = process.env) {
  return parseDatabaseUrl(env.DATABASE_URL);
}

function parsePort(value) {
  if (isBlank(value)) {
    return DEFAULT_PORT;
  }

  const port = Number(value);
  if (!Number.isInteger(port) || port < MIN_PORT || port > MAX_PORT) {
    throw new Error(`PORT muss eine ganze Zahl von ${MIN_PORT} bis ${MAX_PORT} sein, erhalten: "${value}".`);
  }
  return port;
}

function parseTokenSecret(value) {
  if (value === undefined || value.trim() === '') {
    throw new Error('JWT_SECRET fehlt. Bitte in backend/.env setzen, siehe .env.example.');
  }
  return value;
}

/** @returns {string} Adresse der SQLite-Datei mit absolutem Pfad, z. B. "file:/home/anna/backend/prisma/dev.db" */
function parseDatabaseUrl(value) {
  const url = isBlank(value) ? DEFAULT_DATABASE_URL : value.trim();

  const filePath = url.startsWith(SQLITE_URL_PREFIX) ? url.slice(SQLITE_URL_PREFIX.length) : '';
  if (filePath === '') {
    throw new Error(
      `DATABASE_URL muss auf eine SQLite-Datei zeigen, zum Beispiel "${DEFAULT_DATABASE_URL}", erhalten: "${value}".`,
    );
  }
  return `${SQLITE_URL_PREFIX}${toAbsolutePath(filePath)}`;
}

function toAbsolutePath(filePath) {
  return isAbsolute(filePath) ? filePath : resolve(BACKEND_DIR, filePath);
}

function isBlank(value) {
  return value === undefined || value.trim() === '';
}

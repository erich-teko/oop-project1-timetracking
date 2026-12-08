import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { loadPasswordBlocklist, BLOCKLIST_FILES } from './repositories/passwordBlocklist.js';
import { createPrismaClient } from './repositories/prisma/createPrismaClient.js';
import { PrismaRepositories } from './repositories/prisma/PrismaRepositories.js';

/** Signale, mit denen das System oder Ctrl+C den Server beendet. */
const SHUTDOWN_SIGNALS = ['SIGINT', 'SIGTERM'];

/**
 * Startpunkt im Betrieb. Er wählt die Datenbank als Datenablage
 * und übergibt sie der Composition Root in app.js.
 */
function startServer() {
  const config = loadConfig();
  const repositories = new PrismaRepositories({ prisma: createPrismaClient({ databaseUrl: config.databaseUrl }) });
  const app = createApp({
    tokenSecret: config.tokenSecret,
    passwordBlocklist: loadPasswordBlocklist(BLOCKLIST_FILES),
    repositories,
  });

  const server = app.listen(config.port, () => {
    console.log(`Backend läuft auf http://localhost:${config.port}`);
  });

  closeOnShutdown(server, repositories);
}

/** Nimmt keine Anfragen mehr an und schliesst danach die Datenbank. */
function closeOnShutdown(server, repositories) {
  for (const signal of SHUTDOWN_SIGNALS) {
    process.once(signal, () => {
      server.close(() => repositories.close());
    });
  }
}

try {
  startServer();
} catch (error) {
  // Nur die Meldung zeigen. Ein Stacktrace würde sie bei einem Konfigurationsfehler verdecken.
  console.error(`Das Backend startet nicht. ${error.message}`);
  process.exitCode = 1;
}

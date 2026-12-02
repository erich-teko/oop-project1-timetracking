import { loadDatabaseUrl } from '../src/config.js';
import { createPrismaClient } from '../src/repositories/prisma/createPrismaClient.js';
import { seedDemoData } from './seed/demoData.js';

/**
 * Startpunkt für `npm run db:seed`: schreibt die Demo-Daten in die Datenbank aus DATABASE_URL.
 * Die Tabellen müssen schon bestehen, also zuerst `npm run db:migrate`.
 */
async function seed() {
  const databaseUrl = loadDatabaseUrl();
  const prisma = createPrismaClient({ databaseUrl });

  try {
    await seedDemoData({ prisma, demoUserPassword: process.env.DEMO_USER_PASSWORD });
    console.log(`Demo-Daten gespeichert in ${databaseUrl}`);
  } finally {
    await prisma.$disconnect();
  }
}

try {
  await seed();
} catch (error) {
  console.error(`Die Demo-Daten wurden nicht gespeichert. ${error.message}`);
  console.error('Fehlt die Datenbank oder eine Tabelle, zuerst `npm run db:setup` im Hauptverzeichnis ausführen.');
  process.exitCode = 1;
}

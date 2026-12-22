import { PROJECT_STATUS } from '../../src/domain/projects/Project.js';

/**
 * Demo-Projekte des Demo-Benutzers, je eines pro Demo-Kunde aus customerDemo.js.
 * demoKey ist der feste Schlüssel, über den der Seed die Projekte wiederfindet.
 */
export const DEMO_PROJECTS = Object.freeze([
  Object.freeze({ demoKey: 'website', customerKey: 'muster-ag', name: 'Website', targetHours: 40 }),
  Object.freeze({ demoKey: 'hosting', customerKey: 'meier-hans', name: 'Hosting', targetHours: 10 }),
]);

/**
 * Demo-Zeiten des Demo-Benutzers.
 * Die Einträge vom 23.11.2026 stammen aus AK-23.2 und AK-23.3 (#75).
 * Sie zeigen in der Tagesliste die Sortierung, die Tagessumme 5:45 am 23.11. und den Eintrag über Mitternacht,
 * der am 24.11. 2:00 zur Tagessumme beiträgt.
 * Eine offene Zeit fehlt bewusst: Sonst könnte der Demo-Benutzer nach FR-21 keine neue Zeit starten.
 */
export const DEMO_TIME_ENTRIES = Object.freeze([
  Object.freeze({
    demoKey: 'startseite', projectKey: 'website', description: 'Startseite umgesetzt',
    start: '2026-12-01T09:00:00+01:00', end: '2026-12-01T10:00:00+01:00',
  }),
  Object.freeze({
    demoKey: 'tagesliste-morgen', projectKey: 'website', description: 'Anforderungen besprochen',
    start: '2026-11-23T08:00:00+01:00', end: '2026-11-23T09:30:00+01:00',
  }),
  Object.freeze({
    demoKey: 'tagesliste-nachmittag', projectKey: 'hosting', description: 'Server eingerichtet',
    start: '2026-11-23T13:00:00+01:00', end: '2026-11-23T15:15:00+01:00',
  }),
  Object.freeze({
    demoKey: 'tagesliste-nacht', projectKey: 'hosting', description: 'Datenbank migriert',
    start: '2026-11-23T22:00:00+01:00', end: '2026-11-24T02:00:00+01:00',
  }),
]);

/**
 * Legt die Demo-Projekte und Demo-Zeiten an, falls sie fehlen.
 * Stabile Demo-Schlüssel: der Seed setzt ein Beispiel nicht zurück, wenn es bearbeitet wurde.
 * Gehört ein Demo-Projekt nicht dem Demo-Benutzer oder ist es nicht aktiv, schreibt er keine Zeiten dazu.
 *
 * @param {object} db Prisma-Client oder Transaktion
 * @param {number} userId ID des Demo-Benutzers
 */
export async function seedTimeEntryDemo(db, userId) {
  for (const demoProject of DEMO_PROJECTS) {
    const project = await seedProject(db, userId, demoProject);
    if (project.userId !== userId || project.status !== PROJECT_STATUS.ACTIVE) {
      continue;
    }
    for (const demoEntry of DEMO_TIME_ENTRIES.filter((entry) => entry.projectKey === demoProject.demoKey)) {
      await seedTimeEntry(db, userId, project, demoEntry);
    }
  }
}

async function seedProject(db, userId, { demoKey, customerKey, name, targetHours }) {
  const customer = await db.customer.findUnique({ where: { demoKey: customerKey } });
  if (!customer || customer.userId !== userId) {
    throw new Error(`Demo-Kunde "${customerKey}" fehlt oder gehört nicht dem Demo-Benutzer.`);
  }

  return db.project.upsert({
    where: { demoKey },
    update: {},
    create: { demoKey, userId, customerId: customer.id, name, targetHours },
  });
}

async function seedTimeEntry(db, userId, project, { demoKey, description, start, end }) {
  await db.timeEntry.upsert({
    where: { demoKey },
    update: {},
    create: {
      demoKey, userId, projectId: project.id, description, start: new Date(start), end: new Date(end),
    },
  });
}

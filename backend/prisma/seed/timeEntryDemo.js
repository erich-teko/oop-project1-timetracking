import { PROJECT_STATUS } from '../../src/domain/projects/Project.js';

const DEMO_PROJECT_KEY = 'website';
const DEMO_TIME_ENTRY_KEY = 'startseite';
const DEMO_CUSTOMER_KEY = 'muster-ag';

/** Stabile Demo-Schlüssel: der Seed setzt das Beispiel nicht zurück, wenn es bearbeitet wurde. */
export async function seedTimeEntryDemo(db, userId) {
  const customer = await db.customer.findUnique({ where: { demoKey: DEMO_CUSTOMER_KEY } });
  if (!customer || customer.userId !== userId) {
    throw new Error(`Demo-Kunde "${DEMO_CUSTOMER_KEY}" fehlt oder gehört nicht dem Demo-Benutzer.`);
  }

  const project = await db.project.upsert({
    where: { demoKey: DEMO_PROJECT_KEY },
    update: {},
    create: {
      demoKey: DEMO_PROJECT_KEY, userId, customerId: customer.id, name: 'Website', targetHours: 40,
    },
  });
  if (project.userId !== userId || project.status !== PROJECT_STATUS.ACTIVE) return;
  await db.timeEntry.upsert({
    where: { demoKey: DEMO_TIME_ENTRY_KEY },
    update: {},
    create: {
      demoKey: DEMO_TIME_ENTRY_KEY, userId, projectId: project.id, description: 'Startseite umgesetzt',
      start: new Date('2026-12-01T09:00:00+01:00'), end: new Date('2026-12-01T10:00:00+01:00'),
    },
  });
}

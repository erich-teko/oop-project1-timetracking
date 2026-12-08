import { DEMO_CUSTOMER_ID } from '../../src/repositories/projects/DemoProjectCustomers.js';

const DEMO_PROJECT_KEY = 'website';
const DEMO_TIME_ENTRY_KEY = 'startseite';

/** Stabile Demo-Schlüssel: der Seed setzt das Beispiel nicht zurück, wenn es bearbeitet wurde. */
export async function seedTimeEntryDemo(db, userId) {
  const project = await db.project.upsert({
    where: { demoKey: DEMO_PROJECT_KEY },
    update: {},
    create: {
      demoKey: DEMO_PROJECT_KEY, userId, customerId: DEMO_CUSTOMER_ID, name: 'Website', targetHours: 40,
    },
  });
  if (project.userId !== userId || project.status !== 'ACTIVE') return;
  await db.timeEntry.upsert({
    where: { demoKey: DEMO_TIME_ENTRY_KEY },
    update: {},
    create: {
      demoKey: DEMO_TIME_ENTRY_KEY, userId, projectId: project.id, description: 'Startseite umgesetzt',
      start: new Date('2026-12-01T09:00:00+01:00'), end: new Date('2026-12-01T10:00:00+01:00'),
    },
  });
}

import bcrypt from 'bcryptjs';
import { seedCustomerDemo } from './customerDemo.js';
import { seedTimeEntryDemo } from './timeEntryDemo.js';

/**
 * Demo-Benutzer für die lokale Entwicklung.
 * Er meldet sich mit dem Passwort aus DEMO_USER_PASSWORD an wie jedes andere Konto.
 */
export const DEMO_USER = Object.freeze({ id: 1, username: 'demo' });

/** Kostenfaktor für bcrypt. NFR-04 verlangt mindestens 10. */
const BCRYPT_COST_FACTOR = 12;

/**
 * Schreibt die Demo-Daten in die Datenbank.
 *
 * Der Seed lässt sich beliebig oft ausführen, ohne Daten zu verdoppeln.
 * Das Passwort des Demo-Benutzers setzt er jedes Mal neu. Bestehende Demo-Kunden lässt er, wie sie sind.
 * Alle Schreibvorgänge laufen in einer Transaktion: Entweder ist alles gespeichert oder nichts.
 *
 * Features ergänzen ihre Daten in eigenen Dateien, zum Beispiel customerDemo.js und timeEntryDemo.js.
 *
 * @param {object} options
 * @param {import('../../src/generated/prisma/client.ts').PrismaClient} options.prisma
 * @param {string | undefined} options.demoUserPassword Passwort des Demo-Benutzers im Klartext
 */
export async function seedDemoData({ prisma, demoUserPassword }) {
  // bcrypt ist bewusst langsam. Darum entsteht der Hash vor der Transaktion.
  const passwordHash = await hashDemoUserPassword(demoUserPassword);

  await prisma.$transaction(async (transaction) => {
    await seedDemoUser(transaction, passwordHash);
    await seedCustomerDemo(transaction, DEMO_USER.id);
    await seedTimeEntryDemo(transaction, DEMO_USER.id);
  });
}

async function hashDemoUserPassword(password) {
  if (password === undefined || password.trim() === '') {
    throw new Error('DEMO_USER_PASSWORD fehlt. Bitte in backend/.env setzen, Vorlage ist backend/.env.example.');
  }
  return bcrypt.hash(password, BCRYPT_COST_FACTOR);
}

/**
 * Legt den Demo-Benutzer an oder setzt sein Passwort neu.
 * Gehört die ID oder der Name schon einem anderen Konto, bricht der Seed ab.
 * So überschreibt er nie ein selbst registriertes Konto.
 */
async function seedDemoUser(transaction, passwordHash) {
  await ensureNoOtherUserUses(transaction);
  await transaction.user.upsert({
    where: { id: DEMO_USER.id },
    update: { username: DEMO_USER.username, passwordHash },
    create: { ...DEMO_USER, passwordHash },
  });
}

async function ensureNoOtherUserUses(transaction) {
  const conflicting = await transaction.user.findFirst({
    where: {
      OR: [
        { id: DEMO_USER.id, NOT: { username: DEMO_USER.username } },
        { username: DEMO_USER.username, NOT: { id: DEMO_USER.id } },
      ],
    },
  });
  if (conflicting !== null) {
    throw new Error(
      `Das Konto "${conflicting.username}" mit der ID ${conflicting.id} ist nicht der Demo-Benutzer. ` +
        'Der Seed überschreibt es nicht. Bitte eine eigene DATABASE_URL für die Demo-Daten verwenden.',
    );
  }
}

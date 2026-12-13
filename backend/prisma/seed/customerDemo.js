/**
 * Demo-Kunden des Demo-Benutzers: je ein Firmen- und ein Privatkunde.
 * Die Werte stammen aus AK-05.1 und AK-06.1. Die Adresse von Hans Meier ist für die Demo gewählt.
 * demoKey ist der feste Schlüssel, über den der Seed die Kunden wiederfindet.
 */
export const DEMO_CUSTOMERS = Object.freeze([
  Object.freeze({
    demoKey: 'muster-ag',
    type: 'company',
    companyName: 'Muster AG',
    contactPerson: '',
    uidNumber: '',
    street: 'Bahnhofstrasse 1',
    zip: '6003',
    city: 'Luzern',
    country: 'Schweiz',
  }),
  Object.freeze({
    demoKey: 'meier-hans',
    type: 'private',
    firstName: 'Hans',
    lastName: 'Meier',
    street: 'Seestrasse 5',
    zip: '6300',
    city: 'Zug',
    country: 'Schweiz',
  }),
]);

/**
 * Legt die Demo-Kunden an, falls sie fehlen.
 * Einen bestehenden Demo-Kunden ändert der Seed nicht. So bleibt eine Bearbeitung in der Demo erhalten.
 *
 * @param {import('../../src/generated/prisma/client.ts').PrismaClient} db Client oder laufende Transaktion
 * @param {number} userId ID des Demo-Benutzers
 */
export async function seedCustomerDemo(db, userId) {
  for (const customer of DEMO_CUSTOMERS) {
    await db.customer.upsert({
      where: { demoKey: customer.demoKey },
      update: {},
      create: { ...customer, userId },
    });
  }
}

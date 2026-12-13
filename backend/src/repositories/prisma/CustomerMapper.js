import { createCustomer } from '../../domain/customer/customerTypes.js';

/**
 * Übersetzt zwischen der Tabelle Customer und den Domänenklassen (Data Mapper).
 *
 * Welche Klasse entsteht, entscheidet createCustomer() über die Spalte type. Hier steht dafür kein if und kein switch.
 * Fachregeln enthält der Mapper nicht. Diese prüfen die Konstruktoren der Kundenklassen.
 */
export class CustomerMapper {
  /**
   * Leere Felder (NULL) machen die Klassen zu "" oder lehnen sie als fehlende Pflichtfelder ab.
   * Spalten, die eine Klasse nicht kennt, zum Beispiel demoKey, übergeht sie.
   *
   * @param {object} record Zeile aus der Tabelle Customer
   * @returns {import('../../domain/customer/Customer.js').Customer}
   */
  toDomain(record) {
    return createCustomer(record);
  }

  /**
   * Die ID fehlt bewusst. Beim Erfassen vergibt sie die Datenbank, beim Ändern steht sie in der Bedingung.
   * Die Felder der anderen Art fehlen ebenfalls und bleiben darum leer.
   *
   * @param {import('../../domain/customer/Customer.js').Customer} customer
   * @returns {object} Daten für prisma.customer.create() und updateMany()
   */
  toPersistence(customer) {
    const data = customer.toValues();
    delete data.id;
    return data;
  }
}

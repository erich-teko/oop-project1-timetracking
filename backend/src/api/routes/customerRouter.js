import { Router } from 'express';
import { ValidationError } from '../../domain/errors/ValidationError.js';
import { NotFoundError } from '../../domain/errors/NotFoundError.js';
import { CUSTOMER_NOT_FOUND_MESSAGE } from '../../domain/customer/customerMessages.js';

const CREATED = 201;
const NO_CONTENT = 204;

/** Eine ID besteht nur aus Ziffern und beginnt nicht mit 0. */
const ID_PATTERN = /^[1-9]\d*$/;
const INVALID_BODY_MESSAGE = 'Bitte gültige Kundendaten senden.';

/**
 * Endpunkte für Kunden (US-05 bis US-09). app.js hängt den Router nur mit authenticate ein (US-04, NFR-06).
 *
 * | Methode | Adresse | Wirkung |
 * |---|---|---|
 * | GET | / | Kundenliste, sortiert, mit Anzahl Projekte |
 * | POST | / | Kunde erfassen, Antwort 201 |
 * | PUT | /:id | Kunde ändern, alle Felder des Formulars |
 * | DELETE | /:id | Kunde löschen, Antwort 204 |
 *
 * Der Router prüft nur die Form der Anfrage. Die Fachregeln prüfen Service und Domäne.
 *
 * @param {{ customerService: import('../../services/CustomerService.js').CustomerService }} dependencies
 */
export function createCustomerRouter({ customerService }) {
  const router = Router();

  router.get('/', async (req, res) => {
    const entries = await customerService.list(req.userId);
    res.json(entries.map(toListResponse));
  });

  router.post('/', async (req, res) => {
    const customer = await customerService.create(req.userId, customerValuesFrom(req));
    res.status(CREATED).json(toCustomerResponse(customer));
  });

  router.put('/:id', async (req, res) => {
    const customer = await customerService.update(req.userId, customerIdFrom(req), customerValuesFrom(req));
    res.json(toCustomerResponse(customer));
  });

  router.delete('/:id', async (req, res) => {
    await customerService.delete(req.userId, customerIdFrom(req));
    res.status(NO_CONTENT).end();
  });

  return router;
}

/**
 * Eine ungültige ID kann zu keinem Kunden gehören. Sie ergibt darum dasselbe wie ein fremder Kunde (NFR-06).
 * @returns {number}
 * @throws {NotFoundError}
 */
function customerIdFrom(req) {
  const { id } = req.params;
  if (!ID_PATTERN.test(id)) {
    throw new NotFoundError(CUSTOMER_NOT_FOUND_MESSAGE);
  }

  const customerId = Number(id);
  if (!Number.isSafeInteger(customerId)) {
    throw new NotFoundError(CUSTOMER_NOT_FOUND_MESSAGE);
  }
  return customerId;
}

/**
 * @returns {object} die Felder aus dem Inhalt der Anfrage
 * @throws {ValidationError} wenn der Inhalt fehlt oder kein JSON-Objekt ist (NFR-02)
 */
function customerValuesFrom(req) {
  const body = req.body;
  if (body === undefined || body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new ValidationError(INVALID_BODY_MESSAGE);
  }
  return body;
}

/**
 * Alle Felder des Kunden und sein Anzeigename. Die ID des Benutzers bleibt intern.
 * @param {import('../../domain/customer/Customer.js').Customer} customer
 */
function toCustomerResponse(customer) {
  const values = customer.toValues();
  delete values.userId;
  return { ...values, displayName: customer.displayName() };
}

/** Eintrag der Kundenliste mit der Anzahl Projekte (AK-08.1). */
function toListResponse({ customer, projectCount }) {
  return { ...toCustomerResponse(customer), projectCount };
}

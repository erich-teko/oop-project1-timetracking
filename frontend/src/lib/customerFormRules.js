/**
 * Eingabehilfe und Formularwerte für Kunden (NFR-02).
 *
 * Die Prüfungen sparen nur einen unnötigen Aufruf der API und zeigen alle Fehler auf einmal.
 * Verbindlich prüft das Backend: CompanyCustomer und PrivateCustomer (FR-07, FR-08) und Address (FR-09).
 * Die Meldungen sind genau dieselben wie dort. Ändern sie sich im Backend, müssen sie hier nachgeführt werden.
 */

/** Arten von Kunden, wie die API sie kennt. */
export const CUSTOMER_TYPE = Object.freeze({ COMPANY: "company", PRIVATE: "private" });

/** Vorbelegtes Land im Formular (FR-09, A-10). Nur hier, das Backend setzt kein Land von selbst. */
export const DEFAULT_COUNTRY = "Schweiz";

/**
 * Höchstlänge jedes Textfelds, ohne Leerzeichen am Rand (A-15).
 * Spiegelt MAX_TEXT_LENGTH in backend/src/domain/customer/textFields.js. Beide Werte müssen gleich bleiben.
 */
export const MAX_TEXT_LENGTH = 100;

const ADDRESS_FIELDS = ["street", "zip", "city", "country"];

/** Eigene Felder je Art, in der Reihenfolge des Formulars. */
const FIELDS_BY_TYPE = new Map([
  [CUSTOMER_TYPE.COMPANY, ["companyName", "contactPerson", "uidNumber"]],
  [CUSTOMER_TYPE.PRIVATE, ["firstName", "lastName"]],
]);

/** Pflichtfelder je Art mit der Meldung aus dem Backend. */
const REQUIRED_BY_TYPE = new Map([
  [CUSTOMER_TYPE.COMPANY, [["companyName", "Bitte einen Firmennamen eingeben."]]],
  [
    CUSTOMER_TYPE.PRIVATE,
    [
      ["firstName", "Bitte einen Vornamen eingeben."],
      ["lastName", "Bitte einen Nachnamen eingeben."],
    ],
  ],
]);

const REQUIRED_ADDRESS = [
  ["street", "Bitte eine Strasse eingeben."],
  ["zip", "Bitte eine PLZ eingeben."],
  ["city", "Bitte einen Ort eingeben."],
  ["country", "Bitte ein Land eingeben."],
];

const TYPE_MESSAGE = "Bitte Firma oder Privatperson wählen.";
const MISSING_FIELDS_PREFIX = "Bitte alle Pflichtfelder ausfüllen:";
const TOO_LONG_MESSAGE = `Bitte höchstens ${MAX_TEXT_LENGTH} Zeichen eingeben.`;
/** Spiegelt die Schweizer PLZ-Regel aus backend/src/domain/customer/Address.js (FR-09). Beide gleich halten. */
const SWISS_ZIP_PATTERN = /^\d{4}$/;
const SWISS_ZIP_MESSAGE = "PLZ muss 4 Ziffern haben";

/**
 * Alle Felder einer Art, bei denen eine Meldung der API erscheinen kann.
 * @param {string} type "company" oder "private"
 * @returns {string[]}
 */
export function customerFieldNames(type) {
  return ["type", ...ownFields(type), ...ADDRESS_FIELDS];
}

/**
 * Leere Werte für ein neues Formular. Das Land ist mit "Schweiz" vorbelegt (FR-09).
 * @param {string} type "company" oder "private"
 * @returns {Record<string, string>}
 */
export function emptyCustomerValues(type) {
  const values = { type };
  for (const field of [...ownFields(type), ...ADDRESS_FIELDS]) {
    values[field] = "";
  }
  values.country = DEFAULT_COUNTRY;
  return values;
}

/**
 * Werte eines bestehenden Kunden für das Formular "Bearbeiten" (US-07).
 * Fehlt ein Feld in der Antwort der API, bleibt es leer.
 * @param {import("@/api/customerApi.js").Customer} customer
 * @returns {Record<string, string>}
 */
export function valuesFromCustomer(customer) {
  const values = { type: customer.type };
  for (const field of [...ownFields(customer.type), ...ADDRESS_FIELDS]) {
    values[field] = textOf(customer[field]);
  }
  return values;
}

/**
 * Wechselt beim Erfassen die Art. Die Adresse bleibt, die Felder der bisherigen Art fallen weg.
 * @param {Record<string, string>} values bisherige Werte
 * @param {string} type neue Art
 * @returns {Record<string, string>}
 */
export function withCustomerType(values, type) {
  const changed = emptyCustomerValues(type);
  for (const field of ADDRESS_FIELDS) {
    changed[field] = values[field];
  }
  return changed;
}

/**
 * Prüft alle Felder und meldet jeden Fehler beim betroffenen Feld (AK-05.2, AK-05.3, AK-06.2, AK-07.2).
 * Kontaktperson und UID-Nummer sind freiwillig (AK-05.4).
 * Jedes Feld hat höchstens 100 Zeichen, auch die freiwilligen (A-15).
 * Reihenfolge wie im Backend: zuerst leer, dann zu lang, bei der PLZ zuletzt die Schweizer Regel.
 *
 * @param {Record<string, string>} values Werte des Formulars mit type
 * @returns {Record<string, string>} Meldung pro Feld, leer wenn alles passt
 */
export function validateCustomer(values) {
  if (!FIELDS_BY_TYPE.has(values.type)) {
    return { type: TYPE_MESSAGE };
  }

  const errors = {};
  for (const [field, message] of [...requiredOwnFields(values.type), ...REQUIRED_ADDRESS]) {
    if (isBlank(values[field])) {
      errors[field] = message;
    }
  }

  for (const field of [...ownFields(values.type), ...ADDRESS_FIELDS]) {
    if (errors[field] === undefined && isTooLong(values[field])) {
      errors[field] = TOO_LONG_MESSAGE;
    }
  }

  if (errors.zip === undefined && isSwitzerland(values.country) && !SWISS_ZIP_PATTERN.test(values.zip.trim())) {
    errors.zip = SWISS_ZIP_MESSAGE;
  }

  return errors;
}

/**
 * Sammelmeldung über dem Formular mit allen leeren Pflichtfeldern (A-14).
 * Sie ergänzt die Meldungen bei den Feldern, damit man auf einen Blick sieht, was fehlt.
 * Zählt nur leere Felder, nicht zu lange Texte oder eine falsche PLZ.
 * Auch ein leeres Feld, das erst das Backend meldet, erscheint hier, weil die Meldung dieselbe ist.
 *
 * @param {Record<string, string>} errors Meldung pro Feld, wie validateCustomer oder formErrorsFrom sie liefern
 * @param {string} type "company" oder "private"
 * @param {(field: string) => string} labelOf Beschriftung eines Felds im Formular
 * @returns {string | null} die Meldung oder null, wenn kein Pflichtfeld leer ist
 */
export function missingFieldsMessage(errors, type, labelOf) {
  const labels = [];
  for (const [field, message] of [...requiredOwnFields(type), ...REQUIRED_ADDRESS]) {
    if (errors[field] === message) {
      labels.push(labelOf(field));
    }
  }

  if (labels.length === 0) {
    return null;
  }
  return `${MISSING_FIELDS_PREFIX} ${labels.join(", ")}.`;
}

function requiredOwnFields(type) {
  if (!REQUIRED_BY_TYPE.has(type)) {
    return [];
  }
  return REQUIRED_BY_TYPE.get(type);
}

function ownFields(type) {
  if (!FIELDS_BY_TYPE.has(type)) {
    return [];
  }
  return FIELDS_BY_TYPE.get(type);
}

function textOf(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value;
}

function isTooLong(value) {
  if (typeof value !== "string") {
    return false;
  }
  return value.trim().length > MAX_TEXT_LENGTH;
}

function isBlank(value) {
  return typeof value !== "string" || value.trim() === "";
}

/** Eingaben des Benutzers vergleicht das System ohne Gross- und Kleinschreibung und ohne Leerzeichen am Rand, wie im Backend (A-11). */
function isSwitzerland(country) {
  if (typeof country !== "string") {
    return false;
  }
  return country.trim().toLowerCase() === DEFAULT_COUNTRY.toLowerCase();
}

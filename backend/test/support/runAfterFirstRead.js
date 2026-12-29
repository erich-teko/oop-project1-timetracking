/**
 * Umhüllt ein Repository und speichert nach der ersten Abfrage eine andere Änderung.
 * So lässt sich prüfen, ob ein Service alle Daten aus demselben Datenstand liest.
 *
 * @template {object} T
 * @param {T} repository
 * @param {() => Promise<unknown>} change
 * @returns {T}
 */
export function runAfterFirstRead(repository, change) {
  let isFirstRead = true;
  return new Proxy(repository, {
    get: (target, method) => async (...args) => {
      const result = await target[method](...args);
      if (isFirstRead) {
        isFirstRead = false;
        await change();
      }
      return result;
    },
  });
}

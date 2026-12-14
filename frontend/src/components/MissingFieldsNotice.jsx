/**
 * Sammelmeldung über dem Formular, welche Pflichtfelder leer sind (A-14).
 * Ergänzt die Meldungen bei den Feldern. Ohne Meldung zeigt sie nichts.
 *
 * @param {{ message: string | null }} props
 */
function MissingFieldsNotice({ message }) {
  if (!message) {
    return null;
  }

  return (
    <p role="alert" className="mb-4 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
      {message}
    </p>
  );
}

export default MissingFieldsNotice;

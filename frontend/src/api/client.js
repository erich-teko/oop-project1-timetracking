const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export async function apiGet(path) {
  if (!API_BASE_URL) {
    throw new Error("API-Adresse ist nicht konfiguriert");
  }

  const url = `${API_BASE_URL.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;
  let response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error(
      "Die API ist nicht erreichbar. Bitte Verbindung prüfen und erneut versuchen.",
    );
  }

  if (!response.ok) {
    let message = `API-Fehler: ${response.status}`;
    try {
      const data = await response.json();
      if (typeof data?.error?.message === "string") {
        message = data.error.message;
      }
    } catch {
      // Bei ungültiger Fehlerantwort den HTTP-Status verwenden.
    }
    throw new Error(message);
  }

  try {
    return await response.json();
  } catch {
    throw new Error("API-Antwort ist kein gültiges JSON.");
  }
}

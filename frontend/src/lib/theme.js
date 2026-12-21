export const LIGHT = "light";
export const DARK = "dark";

const STORAGE_KEY = "theme";
const DARK_CLASS = "dark";
const DARK_QUERY = "(prefers-color-scheme: dark)";

/**
 * Zuletzt gewähltes Theme aus dem Browser.
 * Ist der Speicher gesperrt, gilt das wie "nichts gespeichert".
 */
function readStoredTheme(browser) {
  try {
    return browser.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function storeTheme(theme, browser) {
  try {
    browser.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Ohne Speicher gilt die Wahl nur bis zum Neuladen der Seite.
  }
}

function showTheme(theme, browser) {
  browser.document.documentElement.classList.toggle(DARK_CLASS, theme === DARK);
}

/**
 * Theme beim Start: zuerst die letzte Wahl, sonst die Einstellung des Systems.
 * @param {Window} browser
 * @returns {"light" | "dark"}
 */
export function initialTheme(browser) {
  const stored = readStoredTheme(browser);
  if (stored === LIGHT || stored === DARK) {
    return stored;
  }
  if (browser.matchMedia(DARK_QUERY).matches) {
    return DARK;
  }
  return LIGHT;
}

/**
 * Setzt das Theme so früh wie möglich, noch vor dem ersten Rendern von React.
 * Im Build kann die Seite trotzdem kurz im hellen Theme erscheinen,
 * weil das Modul-Skript erst nach dem Parsen der Seite läuft.
 */
export function applyInitialTheme(browser = window) {
  showTheme(initialTheme(browser), browser);
}

/**
 * Wechselt zwischen hell und dunkel und merkt sich die Wahl im Browser.
 * Was gerade gilt, steht nur in der Klasse am html-Element. Ein zweiter Zustand ist nicht nötig.
 * @param {Window} browser
 */
export function toggleTheme(browser = window) {
  let next = DARK;
  if (browser.document.documentElement.classList.contains(DARK_CLASS)) {
    next = LIGHT;
  }
  showTheme(next, browser);
  storeTheme(next, browser);
}

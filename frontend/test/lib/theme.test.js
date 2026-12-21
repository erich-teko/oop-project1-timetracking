import { describe, expect, it } from "vitest";
import { applyInitialTheme, initialTheme, toggleTheme } from "../../src/lib/theme.js";

/** Nachbau der Teile von window, die theme.js braucht. */
function createBrowser({ stored, prefersDark = false, storageBlocked = false } = {}) {
  const items = new Map();
  if (stored !== undefined) {
    items.set("theme", stored);
  }
  const classes = new Set();

  return {
    items,
    classes,
    get localStorage() {
      if (storageBlocked) {
        throw new Error("SecurityError");
      }
      return {
        getItem: (key) => items.get(key) ?? null,
        setItem: (key, value) => items.set(key, value),
      };
    },
    matchMedia: () => ({ matches: prefersDark }),
    document: {
      documentElement: {
        classList: {
          contains: (name) => classes.has(name),
          toggle: (name, isOn) => {
            if (isOn) {
              classes.add(name);
            } else {
              classes.delete(name);
            }
          },
        },
      },
    },
  };
}

describe("initialTheme", () => {
  it("A-16: nimmt ohne gespeicherte Wahl die Einstellung des Systems", () => {
    expect(initialTheme(createBrowser({ prefersDark: true }))).toBe("dark");
    expect(initialTheme(createBrowser({ prefersDark: false }))).toBe("light");
  });

  it("A-16: zieht die gespeicherte Wahl der Einstellung des Systems vor", () => {
    expect(initialTheme(createBrowser({ stored: "light", prefersDark: true }))).toBe("light");
    expect(initialTheme(createBrowser({ stored: "dark", prefersDark: false }))).toBe("dark");
  });

  it("A-16: ignoriert einen unbekannten gespeicherten Wert", () => {
    expect(initialTheme(createBrowser({ stored: "blau", prefersDark: true }))).toBe("dark");
  });

  it("A-16: funktioniert auch mit gesperrtem Speicher", () => {
    expect(initialTheme(createBrowser({ storageBlocked: true, prefersDark: true }))).toBe("dark");
  });
});

describe("toggleTheme", () => {
  it("A-16: wechselt hin und zurück und speichert jede Wahl", () => {
    const browser = createBrowser();

    toggleTheme(browser);
    expect(browser.classes.has("dark")).toBe(true);
    expect(browser.items.get("theme")).toBe("dark");

    toggleTheme(browser);
    expect(browser.classes.has("dark")).toBe(false);
    expect(browser.items.get("theme")).toBe("light");
  });

  it("A-16: stellt die letzte Wahl beim nächsten Start wieder her", () => {
    const browser = createBrowser();
    toggleTheme(browser);
    browser.classes.clear();

    applyInitialTheme(browser);

    expect(browser.classes.has("dark")).toBe(true);
  });

  it("A-16: wechselt auch mit gesperrtem Speicher", () => {
    const browser = createBrowser({ storageBlocked: true });

    toggleTheme(browser);

    expect(browser.classes.has("dark")).toBe(true);
  });
});

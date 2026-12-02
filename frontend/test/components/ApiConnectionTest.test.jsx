import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Button } from "@/components/ui/button";
import useSWRMutation from "swr/mutation";
import { apiGet } from "../../src/api/client.js";
import ApiConnectionTest from "../../src/components/ApiConnectionTest.jsx";

vi.mock("@/components/ui/button", () => ({
  Button: vi.fn(({ children, ...props }) => <button {...props}>{children}</button>),
}));
vi.mock("swr/mutation", () => ({ default: vi.fn() }));
vi.mock("../../src/api/client.js", () => ({ apiGet: vi.fn() }));

afterEach(() => {
  vi.clearAllMocks();
});

function renderWithMutation(overrides = {}) {
  const mutation = {
    trigger: vi.fn().mockResolvedValue({ status: "ok" }),
    error: undefined,
    isMutating: false,
    reset: vi.fn(),
    data: undefined,
    ...overrides,
  };
  vi.mocked(useSWRMutation).mockReturnValue(mutation);

  return {
    html: renderToStaticMarkup(<ApiConnectionTest />),
    mutation,
  };
}

describe("ApiConnectionTest", () => {
  it("konfiguriert den Health-Endpunkt als SWR-Mutation", async () => {
    renderWithMutation();
    const [key, fetcher] = vi.mocked(useSWRMutation).mock.calls[0];

    expect(key).toBe("/health");
    await fetcher(key);
    expect(apiGet).toHaveBeenCalledWith("/health");
  });

  it("startet die Mutation beim Klick", () => {
    const { mutation } = renderWithMutation();
    const buttonProps = vi.mocked(Button).mock.calls[0][0];

    buttonProps.onClick();

    expect(mutation.trigger).toHaveBeenCalledOnce();
  });

  it("zeigt den Ladezustand und deaktiviert den Test-Button", () => {
    const { html } = renderWithMutation({ isMutating: true });

    expect(html).toContain("API wird geprüft ...");
    expect(html).toContain("disabled");
  });

  it("zeigt den Erfolgszustand nach einer erfolgreichen Antwort", () => {
    const { html } = renderWithMutation({ data: { status: "ok" } });

    expect(html).toContain('role="status"');
    expect(html).toContain("API-Verbindung erfolgreich.");
  });

  it("zeigt die Backend-Fehlermeldung im Fehlerzustand", () => {
    const { html } = renderWithMutation({
      error: new Error("Der Name fehlt."),
    });

    expect(html).toContain('role="alert"');
    expect(html).toContain("Der Name fehlt.");
  });
});

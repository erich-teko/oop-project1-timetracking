import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import useSWR from "swr";
import { apiGet } from "@/api/client";
import ApiStatus from "../../src/components/ApiStatus.jsx";

vi.mock("swr", () => ({ default: vi.fn() }));
vi.mock("@/api/client", () => ({ apiGet: vi.fn() }));

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

function renderWith(response) {
  vi.mocked(useSWR).mockReturnValue({ data: undefined, error: undefined, ...response });
  return renderToStaticMarkup(<ApiStatus />);
}

describe("ApiStatus", () => {
  it("zeigt Online mit grünem Leuchtpunkt, wenn die API antwortet", () => {
    const html = renderWith({ data: { status: "ok" } });

    expect(html).toContain("Online");
    expect(html).toContain("bg-green-500");
  });

  it("zeigt Offline mit rotem Leuchtpunkt, wenn die API nicht erreichbar ist", () => {
    const html = renderWith({ error: new Error("Die API ist nicht erreichbar.") });

    expect(html).toContain("Offline");
    expect(html).toContain("bg-red-500");
  });

  it("zeigt Offline auch dann, wenn die API vorher erreichbar war", () => {
    const html = renderWith({ data: { status: "ok" }, error: new Error("API-Fehler: 503") });

    expect(html).toContain("Offline");
  });

  it("behauptet vor der ersten Antwort weder Online noch Offline", () => {
    const html = renderWith({});

    expect(html).toContain("Wird geprüft ...");
    expect(html).not.toContain("Online");
    expect(html).not.toContain("Offline");
  });

  it("ist eine reine Anzeige ohne Knopf", () => {
    const html = renderWith({ data: { status: "ok" } });

    expect(html).toContain('role="status"');
    expect(html).not.toContain("<button");
  });

  it("fragt den Health-Endpunkt regelmässig ab", () => {
    renderWith({});
    const [key, fetcher, options] = vi.mocked(useSWR).mock.calls[0];

    expect(key).toBe("/health");
    expect(fetcher).toBe(apiGet);
    expect(options.refreshInterval).toBe(10_000);
  });

  it("prüft nach einem Fehler immer im gleichen Abstand erneut", () => {
    vi.useFakeTimers();
    renderWith({});
    const { onErrorRetry } = vi.mocked(useSWR).mock.calls[0][2];
    const revalidate = vi.fn();
    const retry = { retryCount: 8 };

    onErrorRetry(new Error("Offline"), "/health", {}, revalidate, retry);
    vi.advanceTimersByTime(9_999);
    expect(revalidate).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);

    expect(revalidate).toHaveBeenCalledExactlyOnceWith(retry);
  });

  it("plant bei mehreren Fehlern nur einen Retry", () => {
    vi.useFakeTimers();
    renderWith({});
    const { onErrorRetry } = vi.mocked(useSWR).mock.calls[0][2];
    const revalidate = vi.fn();

    onErrorRetry(new Error("Offline"), "/health", {}, revalidate, { retryCount: 1 });
    vi.advanceTimersByTime(5_000);
    onErrorRetry(new Error("Offline"), "/health", {}, revalidate, { retryCount: 1 });
    vi.advanceTimersByTime(10_000);

    expect(revalidate).toHaveBeenCalledOnce();
  });
});

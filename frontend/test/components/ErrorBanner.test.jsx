import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import ErrorBanner from "../../src/components/ErrorBanner.jsx";

describe("ErrorBanner", () => {
  it("zeigt eine Fehlermeldung mit Alert-Rolle", () => {
    const html = renderToStaticMarkup(
      <ErrorBanner message="Der Name fehlt." onClose={() => {}} />,
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain("Der Name fehlt.");
    expect(html).toContain("Schliessen");
  });

  it("zeigt ohne Fehlermeldung nichts", () => {
    expect(renderToStaticMarkup(
      <ErrorBanner message={null} onClose={() => {}} />,
    )).toBe("");
  });
});

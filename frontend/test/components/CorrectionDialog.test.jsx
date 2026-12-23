import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { CorrectionList } from "../../src/components/CorrectionDialog.jsx";

describe("CorrectionList (#63)", () => {
  it("AK-20.6: zeigt jede Korrektur in der Reihenfolge des Backends", () => {
    const html = renderToStaticMarkup(
      <CorrectionList
        corrections={[
          { entryId: 3, description: "08:00–09:30 wird auf 08:00–09:00 gekürzt" },
          { entryId: 4, description: "09:45–10:30 beginnt neu um 10:00" },
        ]}
      />,
    );

    expect(html.match(/<li>.*?<\/li>/g)).toEqual([
      "<li>08:00–09:30 wird auf 08:00–09:00 gekürzt</li>",
      "<li>09:45–10:30 beginnt neu um 10:00</li>",
    ]);
  });
});

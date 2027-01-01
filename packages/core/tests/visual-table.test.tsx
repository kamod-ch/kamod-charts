import { describe, expect, it } from "vitest";
import { fireEvent, render } from "./testing-library";
import { VisualTable, sortVisualTableRows } from "../src/editorial/visual-table";

const ranking2026 = [
  { key: "ZH", name: "Zürich", value: 90, series: [60, 75, 90] },
  { key: "BE", name: "Bern", value: 60, series: [40, null, 60] },
  { key: "TI", name: "Tessin", value: 10, series: [0, 5, 10] },
];

const ranking2025 = [
  { key: "ZH", name: "Zürich", value: 75 },
  { key: "BE", name: "Bern", value: null, missingLabel: "keine Meldung" },
  { key: "TI", name: "Tessin", value: 5 },
];

describe("VisualTable", () => {
  it("ranks 2026 ZH before BE before TI and keeps missing values last", () => {
    expect(sortVisualTableRows(ranking2026, "desc").map((row) => row.key)).toEqual([
      "ZH",
      "BE",
      "TI",
    ]);
    expect(sortVisualTableRows(ranking2026, "asc").map((row) => row.key)).toEqual([
      "TI",
      "BE",
      "ZH",
    ]);
    expect(sortVisualTableRows(ranking2025, "desc").map((row) => row.key)).toEqual([
      "ZH",
      "TI",
      "BE",
    ]);
  });

  it("keeps ties stable and treats zero as a reported value", () => {
    const tied = [
      { key: "A", name: "Alpha", value: 10 },
      { key: "B", name: "Beta", value: 10 },
      { key: "Z", name: "Zero", value: 0 },
    ];
    expect(sortVisualTableRows(tied, "desc").map((row) => row.key)).toEqual(["A", "B", "Z"]);
    const { container } = render(<VisualTable rows={tied} />);
    expect(container.textContent).toContain("0");
    expect(container.querySelector("[data-visual-table-key='Z']")?.textContent).toContain("3");
  });

  it("shows Bern 2025 without a rank and uses original keys for selection", () => {
    const selected: string[] = [];
    const { container, getByRole } = render(
      <VisualTable rows={ranking2025} onSelect={(key) => selected.push(key)} caption="2025" />,
    );
    const bern = container.querySelector("[data-visual-table-key='BE']");
    expect(bern?.textContent).toContain("keine Meldung");
    expect(bern?.querySelector("td")?.textContent).toBe("—");
    fireEvent.click(getByRole("button", { name: "Bern" }));
    expect(selected).toEqual(["BE"]);
    expect(container.querySelector("[aria-sort='descending']")).not.toBeNull();
  });

  it("sorts, searches, resets, and keeps long names", () => {
    const long = [
      ...ranking2026,
      {
        key: "LONG",
        name: "Ein sehr langer Kantonsname für die Darstellung",
        value: 1,
      },
    ];
    const { container, getByRole, getByLabelText } = render(<VisualTable rows={long} />);
    fireEvent.click(getByRole("button", { name: "Value" }));
    expect(
      [...container.querySelectorAll("[data-visual-table-key]")].map((node) =>
        node.getAttribute("data-visual-table-key"),
      ),
    ).toEqual(["LONG", "TI", "BE", "ZH"]);
    const search = getByLabelText("Search") as HTMLInputElement;
    fireEvent.input(search, { target: { value: "Bern" } });
    expect(container.querySelector("[data-visual-table-key='BE']")?.hasAttribute("hidden")).toBe(
      false,
    );
    fireEvent.click(getByRole("button", { name: "Reset" }));
    expect(
      [...container.querySelectorAll("[data-visual-table-key]")].map((node) =>
        node.getAttribute("data-visual-table-key"),
      ),
    ).toEqual(["ZH", "BE", "TI", "LONG"]);
    expect(container.textContent).toContain("Ein sehr langer Kantonsname");
  });

  it("draws a shared zero axis for negative values", () => {
    const { container } = render(
      <VisualTable
        rows={[
          { key: "P", name: "Plus", value: 8 },
          { key: "N", name: "Minus", value: -4 },
        ]}
      />,
    );
    expect(container.querySelectorAll("[data-visual-table-zero]")).toHaveLength(2);
    expect(container.textContent).toContain("-4");
  });
});

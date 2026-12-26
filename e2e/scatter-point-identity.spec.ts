import { expect, test } from "@playwright/test";

const circleSnapshot = () => {
  const nodes = [...document.querySelectorAll("circle")];
  nodes.forEach((node, index) => {
    node.setAttribute("data-probe", String(index));
  });
  return nodes.map((node) => ({
    key: node.getAttribute("data-kamod-chart-key"),
    cy: node.getAttribute("cy"),
  }));
};

test("a stable point id keeps the circle and updates its position", async ({ page }) => {
  await page.goto("/?page=scatter-identity&stable=1");
  const before = await page.evaluate(circleSnapshot);
  await page.getByTestId("shift-y").click();
  const after = await page.evaluate(() =>
    [...document.querySelectorAll("circle")].map((node) => ({
      probe: node.getAttribute("data-probe"),
      key: node.getAttribute("data-kamod-chart-key"),
      cy: node.getAttribute("cy"),
    })),
  );
  expect(after).toHaveLength(before.length);
  expect(after.every((entry) => entry.probe != null)).toBe(true);
  expect(after.map((entry) => entry.key)).toEqual(before.map((entry) => entry.key));
  expect(after.map((entry) => entry.cy)).not.toEqual(before.map((entry) => entry.cy));
});

test("without a point id a y change replaces the circles", async ({ page }) => {
  await page.goto("/?page=scatter-identity&stable=0");
  await page.evaluate(circleSnapshot);
  await page.getByTestId("shift-y").click();
  const probes = await page.evaluate(() =>
    [...document.querySelectorAll("circle")].map((node) => node.getAttribute("data-probe")),
  );
  expect(probes.length).toBeGreaterThan(0);
  expect(probes.every((probe) => probe == null)).toBe(true);
});

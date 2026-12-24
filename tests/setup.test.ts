import { expect, test } from "vitest";
import { TICK_RATE } from "../src/sim/config";

test("the simulation loads without a browser", () => {
  expect("document" in globalThis).toBe(false);
  expect(TICK_RATE).toBeGreaterThan(0);
});

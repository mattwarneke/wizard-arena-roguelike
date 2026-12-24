import { expect, test } from "vitest";
import { readiness } from "../src/client/readiness";
import { TICK_RATE } from "../src/sim/config";

test("the spell bar counts a cooldown down to ready", () => {
  const readyAt = 100 + 4 * TICK_RATE;
  expect(readiness(100, readyAt, 4)).toEqual({ ready: false, seconds: 4, share: 1 });
  expect(readiness(100 + TICK_RATE, readyAt, 4)).toEqual({ ready: false, seconds: 3, share: 0.75 });
  expect(readiness(readyAt - 1, readyAt, 4).ready).toBe(false);
  expect(readiness(readyAt, readyAt, 4)).toEqual({ ready: true, seconds: 0, share: 0 });
  expect(readiness(readyAt + 500, readyAt, 4).ready).toBe(true);
});

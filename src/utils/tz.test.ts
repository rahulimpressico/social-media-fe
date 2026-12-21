import { addDays, fromInput, monthGrid, toInput, utcToWall, wallToUtc } from "./tz";

test("wall time converts to the right UTC instant across zones", () => {
  expect(wallToUtc({ y: 2026, mo: 6, d: 1, h: 9, mi: 0 }, "America/New_York").toISOString()).toBe("2026-06-01T13:00:00.000Z"); // EDT
  expect(wallToUtc({ y: 2026, mo: 12, d: 1, h: 9, mi: 0 }, "America/New_York").toISOString()).toBe("2026-12-01T14:00:00.000Z"); // EST
  expect(wallToUtc({ y: 2026, mo: 6, d: 1, h: 9, mi: 0 }, "Asia/Kolkata").toISOString()).toBe("2026-06-01T03:30:00.000Z");
});

test("round trips and day rollover", () => {
  const d = new Date("2026-03-09T02:30:00Z");
  expect(utcToWall(d, "Asia/Kolkata")).toMatchObject({ d: 9, h: 8, mi: 0 });
  expect(fromInput(toInput(d, "America/Los_Angeles"), "America/Los_Angeles").toISOString()).toBe(d.toISOString());
});

test("calendar helpers", () => {
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  const g = monthGrid("2026-12-21");
  expect(g).toHaveLength(42);
  expect(g[0]).toBe("2026-11-30"); // Monday on/before Dec 1 2026 (a Tuesday)
});

/* global test expect */

import { DateTime, Duration } from "../../src/luxon";
import { dayDiff } from "../../src/impl/diff";

const DAY = 86400000;

// how the difference used to be computed
function viaDateTimes(earlier, later) {
  const utcDayStart = (dt) => dt.toUTC(0, { keepLocalTime: true }).startOf("day").valueOf();
  return Math.floor(
    Duration.fromMillis(utcDayStart(later) - utcDayStart(earlier)).as("days")
  );
}

test("dayDiff equals the difference of the UTC days for random dates and zones", () => {
  const zones = ["America/New_York", "Asia/Kolkata", "Pacific/Apia", "Pacific/Honolulu", "UTC"];
  // small deterministic generator, so that failures can be reproduced
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

  for (let i = 0; i < 1000; i++) {
    // years 1700 to 2240, with half of the pairs close together
    const ts = Math.floor((random() * 540 - 270) * 365 * DAY);
    const distance = Math.floor(random() * DAY * (i % 2 ? 3 : 100000));
    const a = DateTime.fromMillis(ts, { zone: zones[i % 5] });
    const b = DateTime.fromMillis(ts + distance, { zone: zones[(i >> 2) % 5] });
    expect(dayDiff(a, b)).toBe(viaDateTimes(a, b));
    expect(dayDiff(b, a)).toBe(viaDateTimes(b, a));
  }
});

test.each([
  ["same day", [2020, 5, 1, 0], [2020, 5, 1, 23], 0],
  ["just past midnight", [2020, 5, 1, 23], [2020, 5, 2, 0], 1],
  ["leap day", [2020, 2, 28], [2020, 3, 1], 2],
  ["no leap day", [2100, 2, 28], [2100, 3, 1], 1],
  ["years below 100", [4, 2, 28], [4, 3, 1], 2],
  ["year 99 to 100", [99, 12, 31], [100, 1, 1], 1],
  ["year 0", [0, 1, 1], [1, 1, 1], 366],
  ["negative years", [-1, 12, 31], [0, 1, 1], 1],
  ["backwards", [2020, 5, 3], [2020, 5, 1], -2],
])("dayDiff for %s", (_, from, to, expected) => {
  const a = DateTime.utc(...from),
    b = DateTime.utc(...to);
  expect(dayDiff(a, b)).toBe(expected);
  expect(viaDateTimes(a, b)).toBe(expected);
});

test("dayDiff uses the local dates of both zones", () => {
  const a = DateTime.fromISO("2020-05-01T23:00", { zone: "America/New_York" });
  // the same instant is already the next day in Tokyo
  expect(dayDiff(a, a.setZone("Asia/Tokyo"))).toBe(1);
  expect(a.setZone("Asia/Tokyo").diff(a, "days").days).toBe(0);
});

test("DateTime#diff in days and weeks across a DST change", () => {
  const zone = "America/New_York";
  const a = DateTime.fromISO("2017-03-01T12:00", { zone }),
    b = DateTime.fromISO("2017-03-23T18:00", { zone });
  expect(b.diff(a, ["weeks", "days", "hours"]).toObject()).toEqual({ weeks: 3, days: 1, hours: 6 });
  expect(a.diff(b, "days").days).toBe(-22.25);
});

test("dayDiff throws for invalid dates", () => {
  const invalid = DateTime.invalid("because"),
    valid = DateTime.utc(2020);
  expect(() => dayDiff(invalid, valid)).toThrow("Invalid unit value NaN");
  expect(() => viaDateTimes(invalid, valid)).toThrow("Invalid unit value NaN");
});

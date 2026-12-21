/* global test expect */

import { DateTime } from "../../src/luxon";

const SECOND = 1000;
const HOUR = 3600 * SECOND;
const DAY = 24 * HOUR;
const defaultUnits = ["years", "months", "days", "hours", "minutes", "seconds"];
const allUnits = ["years", "quarters", "months", "weeks", "days", "hours", "minutes", "seconds"];

// tries every unit without skipping any
function withoutSkipping(dt, base, units) {
  const unit =
    units.find((u) => Math.abs(dt.diff(base, u).get(u)) >= 1) || units[units.length - 1];
  return dt.toRelative({ base, unit, locale: "en" });
}

function expectSame(base, dt) {
  expect(dt.toRelative({ base, locale: "en" })).toBe(withoutSkipping(dt, base, defaultUnits));
  expect(dt.toRelative({ base, unit: allUnits, locale: "en" })).toBe(
    withoutSkipping(dt, base, allUnits)
  );
}

test("DateTime#toRelative picks the same unit near the length of every unit", () => {
  const lengths = [1, 60, 3600].map((s) => s * SECOND);
  for (const days of [1, 5, 6, 7, 26, 27, 28, 29, 30, 31, 87, 88, 89, 90, 91, 92, 363, 364, 365, 366]) {
    lengths.push(days * DAY);
  }
  const zone = "America/New_York";
  const bases = ["2019-01-31", "2019-02-28", "2020-02-29", "2017-03-11", "2017-11-04"];
  for (const base of bases.map((s) => DateTime.fromISO(`${s}T12:00`, { zone }))) {
    for (const length of lengths) {
      for (const delta of [-HOUR, -SECOND, -1, 0, 1, HOUR]) {
        expectSame(base, base.plus(length + delta));
        expectSame(base, base.minus(length + delta));
      }
    }
  }
});

test("DateTime#toRelative picks the same unit when a zone skips a day", () => {
  // Samoa had no December 30, 2011
  const zone = "Pacific/Apia";
  for (const start of ["2010-12-31", "2011-09-30", "2011-10-01", "2011-11-30", "2011-12-01"]) {
    for (const end of ["2011-12-29", "2011-12-31", "2012-01-01"]) {
      const a = DateTime.fromISO(`${start}T12:00`, { zone }),
        b = DateTime.fromISO(`${end}T12:00`, { zone });
      for (const hours of [-1, 0, 1]) {
        expectSame(a, b.plus({ hours }));
        expectSame(b.plus({ hours }), a);
      }
    }
  }
});

test("DateTime#toRelative picks the same unit for dates in distant zones", () => {
  for (const days of [0, 1, 6, 7, 27, 28, 29, 31, 89, 90, 364, 365, 366]) {
    for (const hours of [0, 1, 12, 23]) {
      const a = DateTime.fromISO("2019-02-01T00:30", { zone: "Pacific/Kiritimati" }),
        b = a.plus({ days, hours }).setZone("Pacific/Pago_Pago");
      expectSame(a, b);
      expectSame(b, a);
    }
  }
});

test("DateTime#toRelative only computes the diffs it needs", () => {
  const base = DateTime.utc(2020, 5, 1);
  const original = DateTime.prototype.diff;
  const units = [];
  DateTime.prototype.diff = function (other, unit, opts) {
    units.push(unit);
    return original.call(this, other, unit, opts);
  };
  try {
    expect(base.plus({ hours: 3 }).toRelative({ base, locale: "en" })).toBe("in 3 hours");
    expect(units).toEqual(["days", "hours"]);
    units.length = 0;
    expect(base.plus({ years: 3 }).toRelative({ base, locale: "en" })).toBe("in 3 years");
    expect(units).toEqual(["years"]);
  } finally {
    DateTime.prototype.diff = original;
  }
});

test("DateTime#toRelative still handles unusual units and dates", () => {
  const base = DateTime.utc(2020, 5, 1);
  const dt = base.plus({ minutes: 5 });
  expect(dt.toRelative({ base, unit: ["Hour", "minute"], locale: "en" })).toBe("in 5 minute");
  expect(() => dt.toRelative({ base, unit: ["blorp", "minutes"] })).toThrow("Invalid unit blorp");
  expect(base.toRelative({ base, locale: "en" })).toBe("in 0 seconds");
  expect(base.minus(1).toRelative({ base, locale: "en" })).toBe("0 seconds ago");
});

test("DateTime#toRelativeCalendar does not skip units", () => {
  const base = DateTime.utc(2019, 12, 31, 23, 59);
  expect(base.plus({ minutes: 2 }).toRelativeCalendar({ base, locale: "en" })).toBe("next year");
});

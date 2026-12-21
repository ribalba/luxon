/* global test expect */

import { DateTime, Duration } from "../../src/luxon";
import { timePartToMillis } from "../../src/duration";

// how DateTime math used to compute the time part
function viaDuration(dur) {
  return Duration.fromObject({
    years: dur.years - Math.trunc(dur.years),
    quarters: dur.quarters - Math.trunc(dur.quarters),
    months: dur.months - Math.trunc(dur.months),
    weeks: dur.weeks - Math.trunc(dur.weeks),
    days: dur.days - Math.trunc(dur.days),
    hours: dur.hours,
    minutes: dur.minutes,
    seconds: dur.seconds,
    milliseconds: dur.milliseconds,
  }).as("milliseconds");
}

const units = [
  "years",
  "quarters",
  "months",
  "weeks",
  "days",
  "hours",
  "minutes",
  "seconds",
  "milliseconds",
];

test("timePartToMillis is bit-identical to Duration#as", () => {
  // small deterministic generator, so that failures can be reproduced
  let seed = 42;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

  for (let i = 0; i < 5000; i++) {
    const values = {};
    for (const unit of units) {
      const kind = random();
      if (kind < 0.3) continue;
      const value = (random() - 0.5) * 10 ** Math.floor(random() * 6);
      values[unit] = kind < 0.6 ? Math.trunc(value) : value;
    }
    const dur = Duration.fromObject(values);
    // toBe uses Object.is, so this also distinguishes 0 and -0
    expect(timePartToMillis(dur)).toBe(viaDuration(dur));
  }
});

test.each([
  {},
  { hours: -0 },
  { days: -1 },
  { days: 0.1, hours: 0.2 },
  { hours: 1, minutes: -60 },
  { seconds: 0.1, milliseconds: 0.2 },
  { milliseconds: 1e-7 },
  { hours: 1e308 },
  { hours: 1e308, minutes: -1e308 },
  { milliseconds: Number.MAX_VALUE },
])("timePartToMillis matches Duration#as for %j", (values) => {
  const dur = Duration.fromObject(values);
  expect(timePartToMillis(dur)).toBe(viaDuration(dur));
});

test("DateTime math ignores the conversion accuracy of the Duration", () => {
  const dt = DateTime.utc(2020, 1, 1);
  const dur = Duration.fromObject({ months: 0.5 }, { conversionAccuracy: "longterm" });
  expect(dt.plus(dur).toMillis()).toBe(dt.plus({ days: 15 }).toMillis());
});

test("DateTime math still throws for invalid or infinite Durations", () => {
  const dt = DateTime.utc(2020, 1, 1);
  expect(() => dt.plus(Duration.invalid("because"))).toThrow("Invalid unit value NaN");
  const infinite = Duration.fromObject({ hours: 1e308 }).plus({ hours: 1e308 });
  expect(() => dt.plus(infinite)).toThrow("Invalid unit value Infinity");
});

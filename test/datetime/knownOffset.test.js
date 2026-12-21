/* global test expect */

import { DateTime, IANAZone } from "../../src/luxon";

const zone = "America/New_York";
const HOUR = 3600000;

// offset and calendar fields must be the ones of a DateTime created directly from the timestamp
function expectConsistent(dt) {
  const fresh = DateTime.fromMillis(dt.toMillis(), { zone: dt.zone });
  expect(dt.isValid).toBe(true);
  expect(dt.offset).toBe(fresh.offset);
  expect(dt.toObject()).toEqual(fresh.toObject());
}

const transitions = [
  ["spring forward", Date.UTC(2017, 2, 12, 7)],
  ["fall back", Date.UTC(2017, 10, 5, 6)],
];

test.each(transitions)("plus, minus, set and startOf have the right offset near %s", (_, center) => {
  for (let ts = center - 30 * HOUR; ts <= center + 30 * HOUR; ts += HOUR / 2) {
    const dt = DateTime.fromMillis(ts, { zone });
    for (const dur of [{ hours: 1 }, { minutes: -90 }, { days: 1 }, { days: -1, hours: 2 }, {}]) {
      expectConsistent(dt.plus(dur));
      expectConsistent(dt.minus(dur));
    }
    for (const hour of [0, 1, 2, 3, 12]) {
      expectConsistent(dt.set({ hour }));
    }
    expectConsistent(dt.startOf("day"));
    expectConsistent(dt.endOf("day"));
    expectConsistent(dt.startOf("hour"));
    // adding time units only always moves the timestamp by exactly that amount
    expect(dt.plus({ hours: 3 }).toMillis()).toBe(ts + 3 * HOUR);
  }
});

test("Math in an ambiguous hour keeps the side it started on", () => {
  const first = DateTime.fromMillis(Date.UTC(2017, 10, 5, 5, 30), { zone });
  const second = DateTime.fromMillis(Date.UTC(2017, 10, 5, 6, 30), { zone });
  expect(first.plus({ minutes: 10 }).offset).toBe(-240);
  expect(second.plus({ minutes: 10 }).offset).toBe(-300);
  expect(first.set({ minute: 0 }).offset).toBe(-240);
  expect(second.set({ minute: 0 }).offset).toBe(-300);
});

test("Math on a time that was in a hole", () => {
  const hole = DateTime.fromObject({ year: 2017, month: 3, day: 12, hour: 2 }, { zone });
  expect(hole.wasHole).toBe(true);
  const later = hole.plus({ hours: 1 });
  expect(later.wasHole).toBe(false);
  expect(later.toMillis()).toBe(hole.toMillis() + HOUR);
  expectConsistent(later);
  expectConsistent(hole.set({ hour: 2 }));
});

test("Fractions of a millisecond are still dropped from the start time", () => {
  const dt = DateTime.fromMillis(1500000000000.75, { zone });
  expect(dt.plus({ hours: 1 }).toMillis()).toBe(1500000000000 + HOUR);
});

test("Fractional calendar units are still converted to time", () => {
  const dt = DateTime.fromISO("2017-06-01T00:00:00", { zone });
  expect(dt.plus({ days: 0.5 }).toMillis()).toBe(dt.toMillis() + 12 * HOUR);
  expect(dt.plus({ days: 1.5 }).toMillis()).toBe(dt.toMillis() + 36 * HOUR);
});

test("Results outside the range of Date are invalid", () => {
  const dt = DateTime.fromMillis(8.64e15 - HOUR, { zone });
  expect(dt.plus({ hours: 2 }).isValid).toBe(false);
  expect(dt.plus({ days: 2 }).isValid).toBe(false);
});

test("Adding time asks the zone for one offset only", () => {
  const dt = DateTime.fromMillis(1500000000000, { zone });
  const original = IANAZone.prototype.offset;
  let calls = 0;
  IANAZone.prototype.offset = function (ts) {
    calls++;
    return original.call(this, ts);
  };
  try {
    dt.plus({ hours: 1 });
  } finally {
    IANAZone.prototype.offset = original;
  }
  expect(calls).toBe(1);
});

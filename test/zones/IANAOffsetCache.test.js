/* global test expect */

import { DateTime, IANAZone, Settings } from "../../src/luxon";

const HOUR = 3600000;
const DAY = 24 * HOUR;

// reference implementation that asks Intl for every single timestamp
const formatters = {};
function intlOffset(zone, ts) {
  formatters[zone] =
    formatters[zone] ||
    new Intl.DateTimeFormat("en-US", {
      hourCycle: "h23",
      timeZone: zone,
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    });
  const p = {};
  for (const { type, value } of formatters[zone].formatToParts(new Date(ts))) {
    p[type] = parseInt(value, 10);
  }
  const local = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return (local - Math.floor(ts / 1000) * 1000) / 60000;
}

const around = [
  ["America/New_York", Date.UTC(2017, 2, 12, 7)],
  ["America/New_York", Date.UTC(2017, 10, 5, 6)],
  ["Europe/Berlin", Date.UTC(2020, 2, 29, 1)],
  ["America/Sao_Paulo", Date.UTC(2017, 9, 15, 3)],
  ["Australia/Lord_Howe", Date.UTC(2021, 3, 3, 15)], // half-hour DST
  ["Asia/Kolkata", Date.UTC(2020, 0, 1)],
  ["Pacific/Apia", Date.UTC(2011, 11, 30, 10)], // skipped a calendar day
  ["America/New_York", Date.UTC(1967, 3, 30, 7)], // negative timestamps
  ["America/New_York", Date.UTC(1883, 10, 18, 17)], // local mean time with seconds
];

test.each(around)("IANAZone#offset matches Intl on the days around %s %d", (name, center) => {
  Settings.resetCaches();
  const zone = IANAZone.create(name);
  // the second round reads everything from the cache
  for (let round = 0; round < 2; round++) {
    for (let ts = center - 2 * DAY; ts <= center + 2 * DAY; ts += HOUR / 2) {
      for (const delta of [-1000, -1, 0, 1, 1000]) {
        expect(zone.offset(ts + delta)).toBe(intlOffset(name, ts + delta));
      }
    }
  }
});

test("IANAZone#offset switches at the exact millisecond of a transition", () => {
  const zone = IANAZone.create("America/New_York");
  const transition = Date.UTC(2017, 2, 12, 7);
  expect(zone.offset(transition - 1)).toBe(-300);
  expect(zone.offset(transition)).toBe(-240);
});

test("IANAZone#offset works at the upper limit of Date", () => {
  const zone = IANAZone.create("Asia/Tokyo");
  expect(zone.offset(8.64e15 - DAY)).toBe(9 * 60);
  expect(zone.offset(8.64e15 + 1)).toBe(NaN);
  expect(zone.offset(NaN)).toBe(NaN);
});

test("IANAZone#offset stays correct for more days than the cache holds", () => {
  const zone = IANAZone.create("Europe/Berlin");
  const start = Date.UTC(2000, 0, 1, 12);
  for (let i = 0; i < 5000; i++) {
    zone.offset(start + i * DAY);
  }
  for (let i = 0; i < 5000; i += 97) {
    expect(zone.offset(start + i * DAY)).toBe(intlOffset("Europe/Berlin", start + i * DAY));
  }
});

test("Existing DateTimes keep working after the caches are reset", () => {
  const dt = DateTime.fromISO("2017-03-11T12:00:00", { zone: "America/New_York" });
  Settings.resetCaches();
  expect(dt.plus({ days: 1 }).offset).toBe(-240);
});

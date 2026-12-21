/* global test expect */

import { DateTime, Interval, Settings } from "../../src/luxon";

const dt = DateTime.fromISO("2020-05-04T15:02:01", { zone: "America/New_York", locale: "en-US" });

// records the options of every Intl.DateTimeFormat that gets created
function createdFormats(f) {
  const original = Intl.DateTimeFormat;
  const created = [];
  Intl.DateTimeFormat = function (locale, opts) {
    created.push(opts);
    return new original(locale, opts);
  };
  try {
    f();
  } finally {
    Intl.DateTimeFormat = original;
  }
  return created;
}

test("Formatters are reused for equal options and dropped by Settings.resetCaches", () => {
  Settings.resetCaches();
  const format = () => dt.toLocaleString({ month: "long", day: "numeric" });
  expect(createdFormats(format).length).toBe(1);
  expect(createdFormats(format).length).toBe(0);
  // the preset object is a different one with the same content
  expect(createdFormats(() => dt.toLocaleString({ ...DateTime.DATETIME_MED })).length).toBe(1);
  expect(createdFormats(() => dt.toLocaleString(DateTime.DATETIME_MED)).length).toBe(0);
  Settings.resetCaches();
  expect(createdFormats(format).length).toBe(1);
});

test("Options changed by the caller take effect", () => {
  const opts = { month: "long", day: "numeric" };
  expect(dt.toLocaleString(opts)).toBe("May 4");
  opts.month = "numeric";
  expect(dt.toLocaleString(opts)).toBe("5/4");
  delete opts.day;
  expect(dt.toLocaleString(opts)).toBe("5");
});

test("Options passed by the caller are not modified", () => {
  const opts = Object.freeze({ month: "long", day: "numeric" });
  expect(dt.toLocaleString(opts)).toBe("May 4");
  expect(dt.toLocaleParts(opts).length).toBe(3);
  expect(opts).toEqual({ month: "long", day: "numeric" });
});

test("Similar options, locales and zones use different formatters", () => {
  Settings.resetCaches();
  const variants = [
    [dt, { hour: "numeric" }],
    [dt, { minute: "numeric" }],
    [dt, { hour: "2-digit" }],
    [dt, { hour: "numeric", hour12: false }],
    [dt, { hour: "numeric", hour12: true }],
    [dt, { hour: "numeric", hour12: "true" }],
    [dt, { hour: "numeric", hour12: null }],
    [dt, { hour: "numeric", timeZone: "Asia/Tokyo" }],
    [dt, { second: "numeric", fractionalSecondDigits: 1 }],
    [dt, { second: "numeric", fractionalSecondDigits: 2 }],
    [dt, { second: "numeric", fractionalSecondDigits: "2" }],
    [dt.setLocale("de"), { hour: "numeric" }],
    [dt.setZone("Europe/Berlin"), { hour: "numeric" }],
  ];
  for (const [date, opts] of variants) {
    const created = createdFormats(() => date.toLocaleString(opts));
    expect(created.filter((o) => o && (o.hour || o.minute || o.second)).length).toBe(1);
  }
  // now everything comes from the cache and still has to match Intl
  for (const [date, opts] of variants) {
    const direct = new Intl.DateTimeFormat(date.locale, { timeZone: date.zoneName, ...opts });
    expect(date.toLocaleString(opts)).toBe(direct.format(date.toJSDate()));
  }
});

test("Undefined options are the same as missing ones", () => {
  dt.toLocaleString({ year: "numeric" });
  const format = () => expect(dt.toLocaleString({ year: "numeric", month: undefined })).toBe("2020");
  expect(createdFormats(format).length).toBe(0);
});

test("Zones without an Intl equivalent keep their name", () => {
  const fixed = dt.setZone("UTC+4:30");
  expect(fixed.toLocaleString(DateTime.TIME_WITH_SHORT_OFFSET)).toMatch(/11:32:01\sPM UTC\+4:30/);
  expect(fixed.toLocaleString({ hour: "numeric", timeZone: "UTC" })).toMatch(/7\sPM/);
});

test("Missing options and intervals still work", () => {
  expect(dt.toLocaleString()).toBe("5/4/2020");
  expect(dt.toLocaleString(null)).toBe("5/4/2020");
  expect(dt.toLocaleParts().map((p) => p.value)).toEqual(["5", "/", "4", "/", "2020"]);
  expect(dt.resolvedLocaleOptions().locale).toBe("en-US");
  expect(Interval.after(dt, { days: 1 }).toLocaleString(DateTime.DATE_MED)).toMatch(
    /May 4\s–\s5, 2020/
  );
});

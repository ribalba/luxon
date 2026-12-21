/* global test expect */

import { DateTime, Settings } from "../../src/luxon";
import Formatter from "../../src/impl/formatter";

// count how often a format is split into tokens, which happens once per parser
function countParsers(f) {
  const original = Formatter.parseFormat;
  let count = 0;
  Formatter.parseFormat = (fmt) => {
    count++;
    return original(fmt);
  };
  try {
    f();
  } finally {
    Formatter.parseFormat = original;
  }
  return count;
}

test("DateTime.fromFormat builds one parser per format", () => {
  Settings.resetCaches();
  const count = countParsers(() => {
    for (let day = 1; day <= 28; day++) {
      const dt = DateTime.fromFormat(`2020-02-${day}`, "yyyy-MM-d", { zone: "utc" });
      expect(dt.toMillis()).toBe(Date.UTC(2020, 1, day));
    }
  });
  expect(count).toBe(1);
});

test("Settings.resetCaches drops the parsers", () => {
  const parse = () => DateTime.fromFormat("2020", "yyyy");
  parse();
  expect(countParsers(parse)).toBe(0);
  Settings.resetCaches();
  expect(countParsers(parse)).toBe(1);
});

test("DateTime.fromFormat separates locales using the same format", () => {
  for (let i = 0; i < 2; i++) {
    expect(DateTime.fromFormat("mai 2020", "LLLL yyyy", { locale: "fr" }).month).toBe(5);
    expect(DateTime.fromFormat("May 2020", "LLLL yyyy").month).toBe(5);
    expect(DateTime.fromFormat("Mai 2020", "LLLL yyyy", { locale: "de" }).month).toBe(5);
    expect(DateTime.fromFormat("Dezember 2020", "LLLL yyyy", { locale: "de" }).month).toBe(12);
    expect(DateTime.fromFormat("Dezember 2020", "LLLL yyyy").isValid).toBe(false);
  }
});

test("DateTime.fromFormat separates numbering systems using the same format", () => {
  for (let i = 0; i < 2; i++) {
    expect(DateTime.fromFormat("2020", "yyyy").year).toBe(2020);
    expect(DateTime.fromFormat("२०२०", "yyyy", { numberingSystem: "deva" }).year).toBe(2020);
    expect(DateTime.fromFormat("२०२०", "yyyy").isValid).toBe(false);
  }
});

test("DateTime.fromFormat uses a changed default locale at once", () => {
  expect(DateTime.fromFormat("5/25/1982", "D").toISODate()).toBe("1982-05-25");
  try {
    Settings.defaultLocale = "fr";
    expect(DateTime.fromFormat("25/05/1982", "D").toISODate()).toBe("1982-05-25");
  } finally {
    Settings.defaultLocale = null;
  }
  expect(DateTime.fromFormat("5/25/1982", "D").toISODate()).toBe("1982-05-25");
});

test("DateTime.fromFormat uses a changed cutoff year at once", () => {
  const cutoff = Settings.twoDigitCutoffYear;
  try {
    Settings.twoDigitCutoffYear = 60;
    expect(DateTime.fromFormat("55", "yy").year).toBe(2055);
    Settings.twoDigitCutoffYear = 50;
    expect(DateTime.fromFormat("55", "yy").year).toBe(1955);
  } finally {
    Settings.twoDigitCutoffYear = cutoff;
  }
});

test("DateTime.fromFormat works with more formats than the cache holds", () => {
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < 200; i++) {
      const dt = DateTime.fromFormat(`${i} 2020`, `'${i}' yyyy`);
      expect(dt.year).toBe(2020);
    }
  }
});

test("Changing the result of fromFormatExplain does not affect fromFormat", () => {
  DateTime.fromFormat("2020-05", "yyyy-MM");
  const explained = DateTime.fromFormatExplain("2020-05", "yyyy-MM");
  explained.tokens.forEach((token) => (token.val = "d"));
  explained.regex.compile("nothing");
  expect(DateTime.fromFormat("2020-05", "yyyy-MM").toISODate()).toBe("2020-05-01");
  expect(DateTime.fromFormatExplain("2020-05", "yyyy-MM").result).toEqual({ year: 2020, month: 5 });
});

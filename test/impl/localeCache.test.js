/* global test expect */

import { DateTime, Info, Settings } from "../../src/luxon";
import Locale from "../../src/impl/locale";

const Helpers = require("../helpers");

test("Locale.create shares instances with the same settings", () => {
  expect(Locale.create("fr")).toBe(Locale.create("fr"));
  expect(Locale.create("fr", "beng", "islamic")).toBe(Locale.create("fr", "beng", "islamic"));
  expect(Locale.create()).toBe(Locale.create(null, null, null, null));
  expect(DateTime.now().loc).toBe(DateTime.now().loc);
});

test("Locale.create separates instances with different settings", () => {
  const all = [
    Locale.create("en-US"),
    Locale.create("en-US", "beng"),
    Locale.create("en-US", null, "islamic"),
    Locale.create("en-US", "beng", "islamic"),
    Locale.create("en-GB"),
    Locale.create("en-US", null, null, { firstDay: 7, minimalDays: 1, weekend: [6, 7] }),
    // same locale string, but not specified by the user
    Locale.create(null, null, null, null, true),
  ];
  expect(new Set(all).size).toBe(all.length);
  expect(all[1].numberingSystem).toBe("beng");
  expect(all[2].outputCalendar).toBe("islamic");
  expect(all[6].specifiedLocale).toBeFalsy();
});

test("A locale that was not specified still falls back to the system locale", () => {
  const systemLocale = Locale.create().locale;
  const english = Locale.create(null, null, null, null, true);
  Locale.create("en-US");
  expect(english.redefaultToSystem({ numberingSystem: "latn" }).locale).toBe(systemLocale);
  expect(Locale.create("fr").redefaultToEN().locale).toBe("fr");
});

test("Changed Settings apply to new DateTimes at once and not to existing ones", () => {
  const before = DateTime.now();
  const locale = before.locale;
  Helpers.withDefaultLocale("fr", () => {
    expect(DateTime.now().locale).toBe("fr");
    expect(before.locale).toBe(locale);
  });
  expect(DateTime.now().locale).toBe(locale);

  Helpers.setUnset("defaultNumberingSystem")("beng", () => {
    expect(DateTime.now().numberingSystem).toBe("beng");
  });
  expect(DateTime.now().numberingSystem).toBe(null);

  Helpers.setUnset("defaultOutputCalendar")("islamic", () => {
    expect(DateTime.now().outputCalendar).toBe("islamic");
  });
  expect(DateTime.now().outputCalendar).toBe(null);

  const weekSettings = { firstDay: 3, minimalDays: 1, weekend: [1] };
  Helpers.setUnset("defaultWeekSettings")(weekSettings, () => {
    expect(Info.getStartOfWeek({ locale: "de" })).toBe(3);
  });
  expect(Locale.create("de").weekSettings).toBe(null);
});

test("Changing the lists returned by Info does not affect anybody else", () => {
  const lists = [
    () => Info.months("long", { locale: "fr" }),
    () => Info.monthsFormat("short", { locale: "fr" }),
    () => Info.weekdays("long", { locale: "fr" }),
    () => Info.weekdaysFormat("short", { locale: "fr" }),
    () => Info.meridiems({ locale: "my" }),
    () => Info.eras("long", { locale: "fr" }),
    () => Info.months("long", { locale: "en" }),
  ];
  for (const list of lists) {
    const expected = [...list()];
    list().fill("changed");
    expect(list()).toEqual(expected);
  }
  expect(DateTime.utc(2020, 5, 1).setLocale("fr").monthLong).toBe("mai");
});

test("Locale.create works with more locales than the cache holds", () => {
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < 100; i++) {
      const region = String.fromCharCode(65 + Math.floor(i / 26), 65 + (i % 26));
      expect(Locale.create(`de-${region}`).locale).toBe(`de-${region}`);
    }
  }
});

test("Settings.resetCaches drops the shared instances", () => {
  const plain = Locale.create("fr"),
    custom = Locale.create("fr", "beng"),
    unspecified = Locale.create();
  Settings.resetCaches();
  expect(Locale.create("fr")).not.toBe(plain);
  expect(Locale.create("fr", "beng")).not.toBe(custom);
  expect(Locale.create()).not.toBe(unspecified);
});

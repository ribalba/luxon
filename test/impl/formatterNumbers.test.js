/* global test expect */

import { DateTime } from "../../src/luxon";
import Formatter from "../../src/impl/formatter";
import Locale from "../../src/impl/locale";

// how Formatter#num works without the shortcut
function viaNumberFormatter(loc, formatterOpts, n, p, signDisplay) {
  const opts = { ...formatterOpts };
  if (p > 0) opts.padTo = p;
  if (signDisplay) opts.signDisplay = signDisplay;
  return loc.numberFormatter(opts).format(n);
}

const locales = [
  ["en-US", null],
  ["de", null],
  ["fr", "beng"],
  ["en-US", "beng"],
  ["en-US", "latn"],
  ["ar-EG", null],
];
const numbers = [0, -0, 7, 42, 2020, -44, 1.5, -1.5, 0.0004, 1234.5678, "07", 8.64e15, NaN];
const options = [
  {},
  { floor: true },
  { floor: false },
  { padTo: 3 },
  { padTo: 3, floor: true },
  { useGrouping: true },
  { minimumFractionDigits: 2 },
  { useGrouping: undefined },
];

test.each(locales)("Formatter#num is unchanged for %s with numbering system %s", (locale, ns) => {
  const loc = Locale.create(locale, ns);
  for (const opts of options) {
    const formatter = Formatter.create(loc, opts);
    for (const n of numbers) {
      for (const p of [undefined, 0, 2, 4]) {
        for (const signDisplay of [undefined, "always"]) {
          expect(formatter.num(n, p, signDisplay)).toBe(
            viaNumberFormatter(loc, opts, n, p, signDisplay)
          );
        }
      }
    }
  }
});

test("Formatter#num does not modify its options", () => {
  const opts = { floor: true };
  const formatter = Formatter.create(Locale.create("en-US"), opts);
  expect(formatter.num(1.9, 3)).toBe("001");
  expect(formatter.num(1.9)).toBe("1");
  expect(opts).toEqual({ floor: true });
});

test("DateTime#toFormat uses number formatters only if it has to", () => {
  const original = Locale.prototype.numberFormatter;
  let count = 0;
  Locale.prototype.numberFormatter = function (opts) {
    count++;
    return original.call(this, opts);
  };
  try {
    const dt = DateTime.utc(2020, 5, 4, 3, 2, 1);
    expect(dt.toFormat("yyyy-MM-dd H:m:s")).toBe("2020-05-04 3:2:1");
    expect(dt.setLocale("de").toFormat("d. M. yy")).toBe("4. 5. 20");
    expect(count).toBe(0);
    expect(dt.reconfigure({ numberingSystem: "beng" }).toFormat("yyyy-MM-dd")).toBe("২০২০-০৫-০৪");
    expect(count).toBe(3);
  } finally {
    Locale.prototype.numberFormatter = original;
  }
});

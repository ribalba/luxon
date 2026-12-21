/* global test expect */

import {
  parseISODate,
  parseISOIntervalEnd,
  parseISOTimeOnly,
  parseSQL,
} from "../../src/impl/regexParser";

// names and order of the fields matter as well as their values
const fields = ([vals, zone]) => [vals && Object.entries(vals), zone && zone.name];

const time = (h, m, s, ms) => [
  ["hours", h],
  ["minutes", m],
  ["seconds", s],
  ["milliseconds", ms],
];

test.each([
  ["2020", [["year", 2020], ["month", 1], ["day", 1], ...time(0, 0, 0, undefined)], null],
  [
    "2020-05-25T09:08:07.123",
    [["year", 2020], ["month", 5], ["day", 25], ...time(9, 8, 7, 123)],
    null,
  ],
  [
    "2020-05-25T09:08Z",
    [["year", 2020], ["month", 5], ["day", 25], ...time(9, 8, 0, undefined)],
    "UTC",
  ],
  [
    "2020-05-25T09:08-05:30",
    [["year", 2020], ["month", 5], ["day", 25], ...time(9, 8, 0, undefined)],
    "UTC-5:30",
  ],
  // the zone name wins over the offset
  [
    "2020-05-25T09:08+02:00[Europe/Paris]",
    [["year", 2020], ["month", 5], ["day", 25], ...time(9, 8, 0, undefined)],
    "Europe/Paris",
  ],
  [
    "2020-W21-3T09",
    [["weekYear", 2020], ["weekNumber", 21], ["weekday", 3], ...time(9, 0, 0, undefined)],
    null,
  ],
  ["2020-W21", [["weekYear", 2020], ["weekNumber", 21], ["weekday", undefined], ...time(0, 0, 0)], null],
  ["2020-200", [["year", 2020], ["ordinal", 200], ...time(0, 0, 0, undefined)], null],
  ["09:08:07+01:00", time(9, 8, 7, undefined), "UTC+1"],
])("parseISODate extracts all fields of %s", (s, vals, zone) => {
  expect(fields(parseISODate(s))).toEqual([vals, zone]);
});

test("parseISOIntervalEnd extracts partial dates and falls back to full ones", () => {
  const [vals, zone] = parseISOIntervalEnd("05-25T09:08Z");
  expect(vals).toStrictEqual({
    month: 5,
    day: 25,
    weekNumber: undefined,
    weekday: undefined,
    ordinal: undefined,
    hours: 9,
    minutes: 8,
    seconds: 0,
    milliseconds: undefined,
  });
  expect(zone.name).toBe("UTC");
  expect(parseISOIntervalEnd("2020-05-25")).toEqual(parseISODate("2020-05-25"));
});

test("parseSQL and parseISOTimeOnly extract all fields", () => {
  expect(fields(parseSQL("2020-05-25 09:08:07.5 America/New_York"))).toEqual([
    [["year", 2020], ["month", 5], ["day", 25], ...time(9, 8, 7, 500)],
    "America/New_York",
  ]);
  expect(fields(parseSQL("09:08 +03:00"))).toEqual([time(9, 8, 0, undefined), "UTC+3"]);
  expect(fields(parseISOTimeOnly("T09:08"))).toEqual([time(9, 8, 0, undefined), null]);
});

test("Results are independent of each other", () => {
  const [first] = parseISODate("2020-05-25T09:08Z");
  const [second, zone] = parseISODate("2021-06-26");
  expect(first.year).toBe(2020);
  expect(second.year).toBe(2021);
  expect(zone).toBe(null);
});

test("Missing and unparsable input gives nulls", () => {
  for (const input of [null, undefined, "", "blorp"]) {
    expect(parseISODate(input)).toEqual([null, null]);
    expect(parseSQL(input)).toEqual([null, null]);
  }
});

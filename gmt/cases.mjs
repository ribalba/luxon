// Operations from benchmarks/datetime.js and benchmarks/info.js plus common calls on intervals and durations.
import { createRequire } from 'node:module';
const { DateTime, Duration, Info, Interval } = createRequire(import.meta.url)('../build/node/luxon.js');

const start = Date.UTC(2020, 0, 1, 12, 30, 15, 123);
const HOUR = 3600000;
const pad = (n) => String(n).padStart(2, '0');
const zones = ['America/New_York', 'Europe/Berlin', 'Asia/Tokyo', 'America/Los_Angeles'];
const ms = (i) => start + (i % 40000) * HOUR;
const day = (i) => `202${i % 6}-${pad((i % 12) + 1)}-${pad((i % 28) + 1)}`;
const time = (i) => `${pad(i % 24)}:${pad(i % 60)}:${pad((i * 7) % 60)}`;
const dts = Array.from({ length: 500 }, (_, i) => DateTime.fromMillis(ms(i * 37), { zone: zones[i % 4] }));
const dt = (i) => dts[i % 500];
const parser = DateTime.buildFormatParser('yyyy-MM-dd HH:mm:ss');

export const cases = {
  'local with numbers': (i) => DateTime.local(2017, (i % 12) + 1, (i % 28) + 1).valueOf() % 1000003,
  'local with numbers and zone': (i) =>
    DateTime.local(2017, (i % 12) + 1, (i % 28) + 1, 11, 7, 35, { zone: zones[i % 4] }).valueOf() % 1000003,
  fromISO: (i) => DateTime.fromISO(`${day(i)}T${time(i)}.445Z`).valueOf() % 1000003,
  'fromISO with zone': (i) => DateTime.fromISO(`${day(i)}T${time(i)}`, { zone: zones[i % 4] }).valueOf() % 1000003,
  fromSQL: (i) => DateTime.fromSQL(`${day(i)} ${time(i)}.2346`).valueOf() % 1000003,
  fromFormat: (i) => DateTime.fromFormat(`${day(i)} ${time(i)}`, 'yyyy-MM-dd HH:mm:ss').valueOf() % 1000003,
  'fromFormat with zone': (i) =>
    DateTime.fromFormat(`${day(i)} ${time(i)}`, 'yyyy-MM-dd HH:mm:ss', { zone: zones[i % 4] }).valueOf() % 1000003,
  fromFormatParser: (i) => DateTime.fromFormatParser(`${day(i)} ${time(i)}`, parser).valueOf() % 1000003,
  setZone: (i) => DateTime.fromMillis(ms(i)).setZone(zones[i % 4]).hour,
  toFormat: (i) => DateTime.fromMillis(ms(i)).toFormat('yyyy-MM-dd HH:mm'),
  'toFormat with macro': (i) => dt(i).toFormat('T'),
  'toFormat in German': (i) => dt(i).setLocale('de-De').toFormat('d. LLL. HH:mm'),
  toISO: (i) => DateTime.fromMillis(ms(i), { zone: zones[i % 4] }).toISO(),
  toLocaleString: (i) => dt(i).toLocaleString(DateTime.DATETIME_MED),
  plus: (i) => dt(i).plus({ months: i % 14, days: i % 40, hours: 3 }).valueOf() % 1000003,
  'startOf and endOf': (i) => (dt(i).startOf('week').valueOf() + dt(i).endOf('month').valueOf()) % 1000003,
  diff: (i) => Math.round(dt(i).diff(dt(i + 7), ['months', 'days', 'hours']).hours * 10) + 1000,
  toRelative: (i) => dt(i).toRelative({ base: dt(i + 3), locale: 'en' }),
  toRelativeCalendar: (i) => dt(i).toRelativeCalendar({ base: dt(i + 3), locale: 'fi' }),
  'Interval splitBy': (i) => Interval.after(dt(i), { days: 10 }).splitBy({ days: 1 }).length,
  'Duration toFormat': (i) => Duration.fromMillis(ms(i) % 1e9).toFormat('dd:hh:mm:ss'),
  'Info months and weekdays': (i) => Info.months('long').join().length + Info.weekdays(i % 2 ? 'long' : 'short').join().length,
};

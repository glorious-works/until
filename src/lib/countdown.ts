import {
  DAY,
  HOUR,
  MIN,
  SEC,
  canonicalZone,
  cityForZone,
  localToInstant,
  wallOf,
  zoneAbbr,
  zonePlaceName,
} from "./zones";

export type UnitFormat = "wdhms" | "dhms" | "d";

export interface CivilDate {
  year: number;
  month: number;
  day: number;
}

export interface InstantCountdownConfig {
  kind: "instant";
  unit: "wdhms" | "dhms";
  targetMs: number;
  zone?: string;
  name: string;
}

export interface DaysCountdownConfig {
  kind: "days";
  unit: "d";
  date: CivilDate;
  name: string;
}

export type CountdownConfig = InstantCountdownConfig | DaysCountdownConfig;

export interface CountdownCell {
  key: "weeks" | "days" | "hours" | "minutes" | "seconds";
  value: number;
  formatted: string;
  label: string;
  padded: boolean;
}

export type CountdownStatus = "counting" | "today" | "concluded";

export interface CountdownReading {
  status: CountdownStatus;
  cells: CountdownCell[];
  /** Shown on arrival or Just Days today (e.g. "TODAY." or "TIME'S UP."). */
  stamp: string | null;
  targetSummary: string;
  secondaryTargetSummary: string | null;
  tabTitle: string;
  /** Milliseconds until the next visual change, or null when permanently concluded. */
  nextTickMs: number | null;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const pad2 = (n: number) => String(n).padStart(2, "0");

export const MAX_NAME_LENGTH = 100;

export function sanitiseName(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_NAME_LENGTH);
}

/** Add whole calendar months, clamping to the target month's last valid day (e.g. 31 Jan + 1m -> 28 Feb). */
export function addCalendarMonths(d: CivilDate, months: number): CivilDate {
  const totalMonths = d.year * 12 + (d.month - 1) + months;
  const year = Math.floor(totalMonths / 12);
  const month = ((totalMonths % 12) + 12) % 12 + 1;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { year, month, day: Math.min(d.day, lastDay) };
}

export function isValidCivilDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < 1970 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(year, month - 1, day));
  return check.getUTCFullYear() === year && check.getUTCMonth() + 1 === month && check.getUTCDate() === day;
}

export function parseCivilDate(raw: string): CivilDate | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (!isValidCivilDate(year, month, day)) return null;
  return { year, month, day };
}

export function formatCivilDate(d: CivilDate): string {
  return `${String(d.year).padStart(4, "0")}-${pad2(d.month)}-${pad2(d.day)}`;
}

/** Exact civil calendar days from a to b (b minus a), immune to 23- and 25-hour DST days. */
export function civilDayDiff(from: CivilDate, to: CivilDate): number {
  const a = Date.UTC(from.year, from.month - 1, from.day);
  const b = Date.UTC(to.year, to.month - 1, to.day);
  return Math.round((b - a) / DAY);
}

export function formatCivilDateLong(d: CivilDate): string {
  const weekday = new Date(Date.UTC(d.year, d.month - 1, d.day)).getUTCDay();
  return `${WEEKDAYS[weekday]} ${d.day} ${MONTHS[d.month - 1]} ${d.year}`;
}

export function formatInstantLong(ms: number, zone: string, includeSeconds = false): string {
  const w = wallOf(zone, ms);
  const city = cityForZone(zone);
  const abbr = zoneAbbr(zone, ms, city?.cc);
  const time = includeSeconds ? `${pad2(w.hour)}:${pad2(w.minute)}:${pad2(w.second)}` : `${pad2(w.hour)}:${pad2(w.minute)}`;
  return `${WEEKDAYS[w.weekday]} ${w.day} ${MONTHS[w.month - 1]} ${w.year}, ${time} ${abbr}`;
}

function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}

function buildInstantCells(totalSeconds: number, unit: "wdhms" | "dhms"): CountdownCell[] {
  const secInWeek = 7 * 86400;
  let rem = Math.max(0, totalSeconds);

  const cells: CountdownCell[] = [];
  if (unit === "wdhms") {
    const weeks = Math.floor(rem / secInWeek);
    rem %= secInWeek;
    cells.push({
      key: "weeks",
      value: weeks,
      formatted: String(weeks),
      label: plural(weeks, "Week", "Weeks"),
      padded: false,
    });
  }

  const days = Math.floor(rem / 86400);
  rem %= 86400;
  const hours = Math.floor(rem / 3600);
  rem %= 3600;
  const minutes = Math.floor(rem / 60);
  const seconds = rem % 60;

  cells.push(
    { key: "days", value: days, formatted: String(days), label: plural(days, "Day", "Days"), padded: false },
    { key: "hours", value: hours, formatted: pad2(hours), label: plural(hours, "Hour", "Hours"), padded: true },
    { key: "minutes", value: minutes, formatted: pad2(minutes), label: plural(minutes, "Minute", "Minutes"), padded: true },
    { key: "seconds", value: seconds, formatted: pad2(seconds), label: plural(seconds, "Second", "Seconds"), padded: true },
  );

  return cells;
}

function buildTabTitle(status: CountdownStatus, cells: CountdownCell[], config: CountdownConfig): string {
  const namePart = config.name ? ` · ${config.name}` : "";
  if (status === "today") {
    return `Today${namePart} | Until`;
  }
  if (status === "concluded") {
    return config.kind === "days" ? `0 days${namePart} | Until` : `Time's up${namePart} | Until`;
  }
  if (config.kind === "days") {
    const d = cells[0].value;
    return `${d} ${plural(d, "day", "days")}${namePart} | Until`;
  }
  const byKey = Object.fromEntries(cells.map((c) => [c.key, c.value])) as Record<CountdownCell["key"], number>;
  let lead: string;
  if (config.unit === "wdhms" && byKey.weeks > 0) {
    lead = `${byKey.weeks}w ${byKey.days}d`;
  } else if (byKey.days > 0) {
    lead = `${byKey.days}d ${pad2(byKey.hours)}h`;
  } else if (byKey.hours > 0) {
    lead = `${byKey.hours}h ${pad2(byKey.minutes)}m`;
  } else if (byKey.minutes > 0) {
    lead = `${byKey.minutes}m ${pad2(byKey.seconds)}s`;
  } else {
    lead = `${byKey.seconds}s`;
  }
  return `${lead}${namePart} | Until`;
}

/** Read the exact visual state of a countdown at instant nowMs in viewerZone. */
export function readCountdown(config: CountdownConfig, nowMs: number, viewerZone: string): CountdownReading {
  const safeViewerZone = canonicalZone(viewerZone);

  if (config.kind === "days") {
    const nowWall = wallOf(safeViewerZone, nowMs);
    const today: CivilDate = { year: nowWall.year, month: nowWall.month, day: nowWall.day };
    const diff = civilDayDiff(today, config.date);
    const longDate = formatCivilDateLong(config.date);

    if (diff > 0) {
      const cells: CountdownCell[] = [
        { key: "days", value: diff, formatted: String(diff), label: plural(diff, "Day", "Days"), padded: false },
      ];
      return {
        status: "counting",
        cells,
        stamp: null,
        targetSummary: longDate,
        secondaryTargetSummary: null,
        tabTitle: buildTabTitle("counting", cells, config),
        nextTickMs: msUntilNextLocalCheck(safeViewerZone, nowMs),
      };
    }

    if (diff === 0) {
      const cells: CountdownCell[] = [{ key: "days", value: 0, formatted: "0", label: "Days", padded: false }];
      return {
        status: "today",
        cells,
        stamp: "Today",
        targetSummary: longDate,
        secondaryTargetSummary: null,
        tabTitle: buildTabTitle("today", cells, config),
        nextTickMs: msUntilNextLocalCheck(safeViewerZone, nowMs),
      };
    }

    const cells: CountdownCell[] = [{ key: "days", value: 0, formatted: "0", label: "Days", padded: false }];
    return {
      status: "concluded",
      cells,
      stamp: "Passed",
      targetSummary: `Passed on ${longDate}`,
      secondaryTargetSummary: null,
      tabTitle: buildTabTitle("concluded", cells, config),
      nextTickMs: null,
    };
  }

  // Full instant countdown (wdhms or dhms).
  const diffMs = config.targetMs - nowMs;
  const includeSeconds = new Date(config.targetMs).getUTCSeconds() !== 0;
  const eventZone = config.zone ? canonicalZone(config.zone) : null;
  const differentZone = Boolean(eventZone && eventZone !== safeViewerZone);

  const viewerFormatted = formatInstantLong(config.targetMs, safeViewerZone, includeSeconds);
  let secondaryTargetSummary: string | null = null;

  if (differentZone && eventZone) {
    const viewerWall = wallOf(safeViewerZone, config.targetMs);
    const eventWall = wallOf(eventZone, config.targetMs);
    const eventCity = cityForZone(eventZone);
    const eventAbbr = zoneAbbr(eventZone, config.targetMs, eventCity?.cc);
    const eventTime = includeSeconds
      ? `${pad2(eventWall.hour)}:${pad2(eventWall.minute)}:${pad2(eventWall.second)}`
      : `${pad2(eventWall.hour)}:${pad2(eventWall.minute)}`;
    const sameCalendarDay =
      viewerWall.year === eventWall.year && viewerWall.month === eventWall.month && viewerWall.day === eventWall.day;
    const place = zonePlaceName(eventZone);
    const eventDayPart = sameCalendarDay
      ? ""
      : `${WEEKDAYS[eventWall.weekday]} ${eventWall.day} ${MONTHS[eventWall.month - 1]}, `;
    secondaryTargetSummary = `${eventDayPart}${eventTime} ${eventAbbr} in ${place}`;
  }

  if (diffMs <= 0) {
    const cells = buildInstantCells(0, config.unit);
    return {
      status: "concluded",
      cells,
      stamp: "Time's up",
      targetSummary: `Concluded ${viewerFormatted}${differentZone ? " (your time)" : ""}`,
      secondaryTargetSummary,
      tabTitle: buildTabTitle("concluded", cells, config),
      nextTickMs: null,
    };
  }

  const totalSeconds = Math.ceil(diffMs / SEC);
  const cells = buildInstantCells(totalSeconds, config.unit);
  const rem = diffMs % SEC;
  const nextTickMs = rem === 0 ? SEC : rem;

  return {
    status: "counting",
    cells,
    stamp: null,
    targetSummary: `${viewerFormatted}${differentZone ? " (your time)" : ""}`,
    secondaryTargetSummary,
    tabTitle: buildTabTitle("counting", cells, config),
    nextTickMs,
  };
}

/** Schedule next check for Just Days: exact ms to local midnight, capped at 60s so sleep wakes quickly. */
function msUntilNextLocalCheck(zone: string, nowMs: number): number {
  const w = wallOf(zone, nowMs);
  const approxNextMidnight = localToInstant(zone, w.year, w.month, w.day + 1, 0, 0, 0);
  const untilMidnight = approxNextMidnight - nowMs;
  if (untilMidnight <= 0) return MIN;
  return Math.min(Math.max(untilMidnight, SEC), MIN);
}

export interface BuilderDraft {
  name: string;
  unit: UnitFormat;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  seconds: number; // preserved when editing a link that had non-zero seconds
  zone: string;
}

/** Sensible fresh builder defaults: tomorrow at 09:00 in the browser's zone. */
export function defaultBuilderDraft(nowMs: number, browserZone: string): BuilderDraft {
  const zone = canonicalZone(browserZone);
  const today = wallOf(zone, nowMs);
  const tomorrowUtc = new Date(Date.UTC(today.year, today.month - 1, today.day + 1));
  const tomorrow: CivilDate = {
    year: tomorrowUtc.getUTCFullYear(),
    month: tomorrowUtc.getUTCMonth() + 1,
    day: tomorrowUtc.getUTCDate(),
  };
  return {
    name: "",
    unit: "dhms",
    date: formatCivilDate(tomorrow),
    time: "09:00",
    seconds: 0,
    zone,
  };
}

/** Convert an existing countdown config back into editable builder fields. */
export function configToDraft(config: CountdownConfig, browserZone: string): BuilderDraft {
  const fallbackZone = canonicalZone(browserZone);
  if (config.kind === "days") {
    return {
      name: config.name,
      unit: "d",
      date: formatCivilDate(config.date),
      time: "09:00",
      seconds: 0,
      zone: fallbackZone,
    };
  }
  const zone = config.zone ? canonicalZone(config.zone) : fallbackZone;
  const w = wallOf(zone, config.targetMs);
  return {
    name: config.name,
    unit: config.unit,
    date: formatCivilDate({ year: w.year, month: w.month, day: w.day }),
    time: `${pad2(w.hour)}:${pad2(w.minute)}`,
    seconds: w.second,
    zone,
  };
}

/** Build a validated CountdownConfig from builder form fields, or return null if incomplete. */
export function draftToConfig(draft: BuilderDraft): CountdownConfig | null {
  const date = parseCivilDate(draft.date);
  if (!date) return null;
  const name = sanitiseName(draft.name);

  if (draft.unit === "d") {
    return { kind: "days", unit: "d", date, name };
  }

  const timeMatch = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(draft.time.trim());
  if (!timeMatch) return null;
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  const second = timeMatch[3] !== undefined ? Number(timeMatch[3]) : draft.seconds;
  if (hour > 23 || minute > 59 || second > 59) return null;

  const zone = canonicalZone(draft.zone);
  const targetMs = localToInstant(zone, date.year, date.month, date.day, hour, minute, second);
  return { kind: "instant", unit: draft.unit, targetMs, zone, name };
}

export const FORMAT_LABELS: Record<UnitFormat, { short: string; full: string }> = {
  wdhms: { short: "Weeks, days, hours, min, sec", full: "Weeks / Days / Hours / Minutes / Seconds" },
  dhms: { short: "Days, hours, min, sec", full: "Days / Hours / Minutes / Seconds" },
  d: { short: "Just days", full: "Just Days" },
};

export { DAY, HOUR, MIN, SEC };

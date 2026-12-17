import data from "../data/cities.json";

export const SEC = 1000;
export const MIN = 60 * SEC;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

export interface City {
  id: string;
  name: string;
  country: string;
  cc: string;
  zone: string;
  aka?: string;
}

export interface WallClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
}

export interface ZoneOption {
  zone: string;
  label: string;
  detail: string;
  country?: string;
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();
const abbrFmtCache = new Map<string, Intl.DateTimeFormat>();
const validCache = new Map<string, boolean>();

function zoneFmt(zone: string): Intl.DateTimeFormat {
  let f = fmtCache.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    });
    fmtCache.set(zone, f);
  }
  return f;
}

function abbrFmt(locale: string, zone: string): Intl.DateTimeFormat {
  const key = `${locale}|${zone}`;
  let f = abbrFmtCache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName: "short" });
    abbrFmtCache.set(key, f);
  }
  return f;
}

/** True when the runtime accepts this IANA time zone name. */
export function isValidZone(zone: string): boolean {
  if (!zone || zone.length > 64) return false;
  const cached = validCache.get(zone);
  if (cached !== undefined) return cached;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    validCache.set(zone, true);
    return true;
  } catch {
    validCache.set(zone, false);
    return false;
  }
}

// Chrome and Node (V8) report some zones under legacy IANA names.
const RENAMED: Record<string, string> = {
  "America/Buenos_Aires": "America/Argentina/Buenos_Aires",
  "America/Godthab": "America/Nuuk",
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Rangoon": "Asia/Yangon",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Etc/UTC": "UTC",
  "Etc/GMT": "UTC",
  "Europe/Kiev": "Europe/Kyiv",
};

export function canonicalZone(zone: string): string {
  return RENAMED[zone] ?? zone;
}

export function detectBrowserZone(): string {
  try {
    const raw = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const canon = canonicalZone(raw);
    if (isValidZone(canon)) return canon;
  } catch {
    // Fall back to UTC below.
  }
  return "UTC";
}

/** Offset from UTC in minutes at instant ms for the given IANA zone. */
export function offsetMin(zone: string, ms: number): number {
  const parts: Record<string, string> = {};
  for (const { type, value } of zoneFmt(zone).formatToParts(new Date(ms))) {
    parts[type] = value;
  }
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour) % 24,
    Number(parts.minute),
    Number(parts.second),
  );
  return Math.round((asUtc - Math.floor(ms / SEC) * SEC) / MIN);
}

/** Wall-clock date and time in the given IANA zone at instant ms. */
export function wallOf(zone: string, ms: number): WallClock {
  const off = offsetMin(zone, ms);
  const d = new Date(ms + off * MIN);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
    weekday: d.getUTCDay(),
  };
}

/**
 * Convert a wall-clock reading in an IANA zone into an exact epoch millisecond instant.
 * During a spring-forward gap it lands cleanly after the skipped hour.
 */
export function localToInstant(
  zone: string,
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
): number {
  const guess = Date.UTC(year, month - 1, day, hour, minute, second);
  const first = guess - offsetMin(zone, guess) * MIN;
  return guess - offsetMin(zone, first) * MIN;
}

/** Short zone abbreviation for display only (e.g. GMT, BST, AEDT), or UTC offset fallback. */
export function zoneAbbr(zone: string, ms: number, country?: string): string {
  if (zone === "UTC") return "UTC";
  const locales = country ? [`en-${country}`, "en-GB", "en-US"] : ["en-GB", "en-US"];
  for (const loc of locales) {
    try {
      const part = abbrFmt(loc, zone)
        .formatToParts(new Date(ms))
        .find((p) => p.type === "timeZoneName")?.value;
      if (part === "GMT+0") return "GMT";
      if (part && !/^(GMT|UTC)[+−-]/.test(part)) return part;
    } catch {
      // Try next locale.
    }
  }
  return formatUtcOffset(offsetMin(zone, ms));
}

export function formatUtcOffset(min: number): string {
  if (min === 0) return "UTC+0";
  const sign = min > 0 ? "+" : "−";
  const abs = Math.abs(min);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `UTC${sign}${h}${m ? `:${String(m).padStart(2, "0")}` : ""}`;
}

let cachedCities: City[] | null = null;
export function getCities(): City[] {
  if (!cachedCities) {
    cachedCities = (data as City[]).filter((c) => isValidZone(c.zone));
  }
  return cachedCities;
}

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export function cityForZone(zone: string): City | undefined {
  const canon = canonicalZone(zone);
  const tail = fold(canon.split("/").pop() ?? "");
  const list = getCities();
  return list.find((c) => c.zone === canon && fold(c.name) === tail) ?? list.find((c) => c.zone === canon);
}

/** Human-readable place name for a zone (e.g. "London", "Sydney", "UTC"). */
export function zonePlaceName(zone: string): string {
  const canon = canonicalZone(zone);
  if (canon === "UTC") return "UTC";
  const city = cityForZone(canon);
  if (city) return city.name;
  const tail = canon.split("/").pop() ?? canon;
  return tail.replace(/_/g, " ");
}

// Common ambiguous zone abbreviations: shown for display, never accepted as search input.
const ABBREVIATIONS = new Set(
  (
    "GMT BST IST WET WEST CET CEST EET EEST MSK TRT GST PKT NPT WIB WITA WIT ICT HKT SGT PHT CST JST KST " +
    "AWST ACST ACDT AEST AEDT NZST NZDT HST AKST AKDT PST PDT MST MDT CDT EST EDT AST ADT NST NDT BRT ART CLT CLST " +
    "WAT CAT EAT SAST IRST AFT"
  ).split(" "),
);

/**
 * True when the query is an ambiguous zone abbreviation.
 * Rejects uppercase abbreviations unconditionally (e.g. "IST", "BST", "CST"), and also flags
 * lowercase abbreviations (e.g. "bst", "pst", "est") that do not start any curated city or country name.
 */
export function isAbbreviation(query: string): boolean {
  const trimmed = query.trim();
  const upper = trimmed.toUpperCase();
  if (!ABBREVIATIONS.has(upper)) return false;
  if (trimmed === upper) return true;
  const q = fold(trimmed);
  const matchesPlace = getCities().some(
    (c) => fold(c.name).startsWith(q) || (c.aka ? fold(c.aka).startsWith(q) : false) || fold(c.country).startsWith(q),
  );
  return !matchesPlace;
}

const COUNTRY_AKA: Record<string, string> = { GB: "uk britain", US: "usa us", AE: "uae" };

const startsWord = (s: string, w: string) => s.split(" ").some((x) => x.startsWith(w));

let allIanaZones: string[] | null = null;
function supportedIanaZones(): string[] {
  if (allIanaZones) return allIanaZones;
  try {
    const raw = Intl.supportedValuesOf("timeZone");
    allIanaZones = ["UTC", ...raw.map(canonicalZone).filter((z, i, arr) => isValidZone(z) && arr.indexOf(z) === i)];
  } catch {
    allIanaZones = ["UTC", ...Array.from(new Set(getCities().map((c) => c.zone)))];
  }
  return allIanaZones;
}

/**
 * Search cities, countries, and IANA zone names.
 * Rejects ambiguous zone abbreviations (except UTC, which is an unambiguous standard).
 */
export function searchZones(query: string, limit = 8): ZoneOption[] {
  const trimmed = query.trim();
  if (!trimmed || isAbbreviation(trimmed)) return [];
  const q = fold(trimmed);
  if (!q) return [];

  const words = q.split(" ");
  const scored: [number, ZoneOption][] = [];

  if ("utc".startsWith(q) || "coordinated universal time".includes(q)) {
    scored.push([q === "utc" ? 0 : 2, { zone: "UTC", label: "UTC", detail: "Coordinated Universal Time" }]);
  }

  for (const c of getCities()) {
    const name = fold(c.name);
    const aka = c.aka ? fold(c.aka) : "";
    const zone = fold(c.zone.replace(/_/g, " "));
    const country = fold(c.country);
    const countryAka = COUNTRY_AKA[c.cc] ?? "";
    let score = -1;
    if (name === q || aka === q) score = 0;
    else if (name.startsWith(q) || aka.startsWith(q)) score = 1;
    else if (startsWord(name, q)) score = 2;
    else if (country === q || `${country} ${countryAka}`.split(" ").includes(q)) score = 3;
    else if (country.startsWith(q) || startsWord(country, q) || startsWord(countryAka, q)) score = 4;
    else if (zone.startsWith(q) || startsWord(zone, q)) score = 5;
    else if (words.length > 1 && words.every((w) => startsWord(`${name} ${aka} ${country} ${countryAka} ${zone}`, w))) score = 6;
    if (score >= 0) {
      scored.push([score, { zone: c.zone, label: `${c.name}, ${c.country}`, detail: c.zone, country: c.cc }]);
    }
  }

  if (scored.length < limit) {
    const seenZones = new Set(scored.map(([, opt]) => opt.zone));
    for (const z of supportedIanaZones()) {
      if (seenZones.has(z)) continue;
      const zFold = fold(z.replace(/_/g, " "));
      if (zFold === q || zFold.startsWith(q) || startsWord(zFold, q) || words.every((w) => zFold.includes(w))) {
        scored.push([7, { zone: z, label: zonePlaceName(z), detail: z }]);
        seenZones.add(z);
      }
    }
  }

  const deduped: ZoneOption[] = [];
  const seenKey = new Set<string>();
  for (const [, opt] of scored.sort((a, b) => a[0] - b[0] || a[1].label.localeCompare(b[1].label))) {
    const key = `${opt.label}|${opt.zone}`;
    if (seenKey.has(key)) continue;
    seenKey.add(key);
    deduped.push(opt);
    if (deduped.length >= limit) break;
  }
  return deduped;
}

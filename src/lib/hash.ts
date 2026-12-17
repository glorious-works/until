import {
  formatCivilDate,
  isValidCivilDate,
  parseCivilDate,
  type CountdownConfig,
  type UnitFormat,
} from "./countdown";
import { canonicalZone, isValidZone } from "./zones";

export const MAX_NAME_LENGTH = 100;

export type HashParseResult =
  | { kind: "empty" }
  | { kind: "valid"; config: CountdownConfig }
  | { kind: "invalid"; reason: string };

export function sanitiseName(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_NAME_LENGTH);
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatUtcTimestamp(ms: number): string {
  const d = new Date(ms);
  const y = String(d.getUTCFullYear()).padStart(4, "0");
  const mo = pad2(d.getUTCMonth() + 1);
  const da = pad2(d.getUTCDate());
  const h = pad2(d.getUTCHours());
  const mi = pad2(d.getUTCMinutes());
  const s = d.getUTCSeconds();
  return s === 0 ? `${y}-${mo}-${da}T${h}:${mi}Z` : `${y}-${mo}-${da}T${h}:${mi}:${pad2(s)}Z`;
}

function parseUtcTimestamp(raw: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?Z$/.exec(raw.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const hour = Number(m[4]);
  const minute = Number(m[5]);
  const second = m[6] ? Number(m[6]) : 0;
  if (!isValidCivilDate(year, month, day)) return null;
  if (hour > 23 || minute > 59 || second > 59) return null;
  return Date.UTC(year, month - 1, day, hour, minute, second);
}

/** Encode an event title safely for URL fragments: readable '+' for spaces, safe across messengers. */
function encodeName(name: string): string {
  return encodeURIComponent(name)
    .replace(/%20/g, "+")
    .replace(/[!'()*]/g, (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** Encode an IANA zone keeping '/' readable while escaping anything unexpected. */
function encodeZone(zone: string): string {
  return zone
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
}

function safeDecode(raw: string): string | null {
  try {
    return decodeURIComponent(raw.replace(/\+/g, " "));
  } catch {
    return null;
  }
}

/**
 * Encode a countdown into a shareable URL fragment.
 * Always ends with `u=<unit>` (an ASCII letter) so chat auto-linkers never clip trailing punctuation.
 */
export function encodeHash(config: CountdownConfig): string {
  const parts: string[] = [];
  const name = sanitiseName(config.name);

  if (config.kind === "days") {
    parts.push(`t=${formatCivilDate(config.date)}`);
    if (name) parts.push(`n=${encodeName(name)}`);
    parts.push("u=d");
    return `#${parts.join("&")}`;
  }

  parts.push(`t=${formatUtcTimestamp(config.targetMs)}`);
  if (config.zone) {
    const canon = canonicalZone(config.zone);
    if (isValidZone(canon)) parts.push(`z=${encodeZone(canon)}`);
  }
  if (name) parts.push(`n=${encodeName(name)}`);
  parts.push(`u=${config.unit}`);
  return `#${parts.join("&")}`;
}

function isUnitFormat(v: string): v is UnitFormat {
  return v === "wdhms" || v === "dhms" || v === "d";
}

export function decodeHash(hash: string): HashParseResult {
  const body = hash.startsWith("#") ? hash.slice(1).trim() : hash.trim();
  if (!body) return { kind: "empty" };

  const params = new Map<string, string>();
  for (const pair of body.split("&")) {
    if (!pair) continue;
    const eq = pair.indexOf("=");
    if (eq <= 0) return { kind: "invalid", reason: "That link is incomplete." };
    const k = pair.slice(0, eq);
    const v = safeDecode(pair.slice(eq + 1));
    if (v === null) return { kind: "invalid", reason: "That link could not be read." };
    params.set(k, v);
  }

  const rawT = params.get("t");
  if (!rawT) {
    return { kind: "invalid", reason: "That link is missing a target date." };
  }

  const rawU = params.get("u");
  let unit: UnitFormat;
  if (rawU === undefined) {
    unit = /^\d{4}-\d{2}-\d{2}$/.test(rawT) ? "d" : "dhms";
  } else if (isUnitFormat(rawU)) {
    unit = rawU;
  } else {
    return { kind: "invalid", reason: "That link names an unknown countdown format." };
  }

  const name = sanitiseName(params.get("n") ?? "");

  if (unit === "d") {
    const date = parseCivilDate(rawT);
    if (!date) {
      return { kind: "invalid", reason: "That link has an invalid calendar date." };
    }
    return { kind: "valid", config: { kind: "days", unit: "d", date, name } };
  }

  const targetMs = parseUtcTimestamp(rawT);
  if (targetMs === null) {
    return { kind: "invalid", reason: "That link has an invalid target date or time." };
  }

  const rawZ = params.get("z");
  let zone: string | undefined;
  if (rawZ) {
    const canon = canonicalZone(rawZ.trim());
    if (isValidZone(canon)) zone = canon;
  }

  return {
    kind: "valid",
    config: { kind: "instant", unit, targetMs, zone, name },
  };
}

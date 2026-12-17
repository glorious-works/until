import { describe, expect, it } from "vitest";
import {
  canonicalZone,
  formatUtcOffset,
  getCities,
  isAbbreviation,
  isValidZone,
  localToInstant,
  offsetMin,
  searchZones,
  wallOf,
  zonePlaceName,
} from "@glorious-works/signal-ui/zones";

describe("zones", () => {
  it("validates every curated city zone and maps runtime canonical names back", () => {
    const cities = getCities();
    expect(cities.length).toBeGreaterThan(100);
    for (const c of cities) {
      expect(isValidZone(c.zone)).toBe(true);
      const resolved = new Intl.DateTimeFormat("en-GB", { timeZone: c.zone }).resolvedOptions().timeZone;
      expect(canonicalZone(resolved)).toBe(c.zone);
    }
  });

  it("normalises legacy IANA names", () => {
    expect(canonicalZone("Asia/Calcutta")).toBe("Asia/Kolkata");
    expect(canonicalZone("Europe/Kiev")).toBe("Europe/Kyiv");
    expect(canonicalZone("Etc/UTC")).toBe("UTC");
  });

  it("converts wall-clock times accurately across winter and summer DST", () => {
    // London GMT (winter): 09:00 local == 09:00 UTC
    expect(localToInstant("Europe/London", 2026, 12, 25, 9, 0, 0)).toBe(Date.UTC(2026, 11, 25, 9, 0, 0));
    // London BST (summer): 09:00 local == 08:00 UTC
    expect(localToInstant("Europe/London", 2027, 7, 17, 9, 0, 0)).toBe(Date.UTC(2027, 6, 17, 8, 0, 0));
    // Sydney AEDT (Dec): 00:00 local == previous day 13:00 UTC
    expect(localToInstant("Australia/Sydney", 2026, 12, 25, 0, 0, 0)).toBe(Date.UTC(2026, 11, 24, 13, 0, 0));
    // Delhi (+5:30): 09:00 local == 03:30 UTC
    expect(localToInstant("Asia/Kolkata", 2026, 12, 25, 9, 0, 0)).toBe(Date.UTC(2026, 11, 25, 3, 30, 0));
  });

  it("handles DST spring-forward skipped hour without crashing or producing NaN", () => {
    // UK springs forward on Sun 28 Mar 2027 at 01:00 -> 02:00 BST
    const ms = localToInstant("Europe/London", 2027, 3, 28, 1, 30, 0);
    expect(Number.isFinite(ms)).toBe(true);
    const w = wallOf("Europe/London", ms);
    expect(w.year).toBe(2027);
    expect(w.month).toBe(3);
    expect(w.day).toBe(28);
    expect(w.hour).toBe(2);
    expect(w.minute).toBe(30);
  });

  it("rejects ambiguous zone abbreviations as search input while allowing UTC and city names", () => {
    expect(isAbbreviation("IST")).toBe(true);
    expect(isAbbreviation("CST")).toBe(true);
    expect(isAbbreviation("BST")).toBe(true);
    expect(isAbbreviation("bst")).toBe(true);
    expect(isAbbreviation("pst")).toBe(true);
    expect(isAbbreviation("AEDT")).toBe(true);
    expect(isAbbreviation("UTC")).toBe(false);

    expect(searchZones("IST")).toEqual([]);
    expect(searchZones("bst")).toEqual([]);
    expect(searchZones("CST")).toEqual([]);
    expect(searchZones("EST")).toEqual([]);

    expect(searchZones("UTC")[0]?.zone).toBe("UTC");
    expect(searchZones("London")[0]?.zone).toBe("Europe/London");
    expect(searchZones("Sydney")[0]?.zone).toBe("Australia/Sydney");
    expect(searchZones("Mumbai")[0]?.zone).toBe("Asia/Kolkata");
    expect(searchZones("UK").some((z) => z.zone === "Europe/London")).toBe(true);
  });

  it("formats UTC offsets with typographic minus sign", () => {
    expect(formatUtcOffset(0)).toBe("UTC+0");
    expect(formatUtcOffset(60)).toBe("UTC+1");
    expect(formatUtcOffset(330)).toBe("UTC+5:30");
    expect(formatUtcOffset(-360)).toBe("UTC−6");
    expect(offsetMin("Australia/Sydney", Date.UTC(2026, 11, 25, 0, 0))).toBe(660);
    expect(zonePlaceName("Europe/London")).toBe("London");
    expect(zonePlaceName("UTC")).toBe("UTC");
  });
});

import { describe, expect, it } from "vitest";
import {
  addCalendarMonths,
  civilDayDiff,
  configToDraft,
  defaultBuilderDraft,
  draftToConfig,
  isValidCivilDate,
  parseCivilDate,
  readCountdown,
  type DaysCountdownConfig,
  type InstantCountdownConfig,
} from "./countdown";

describe("countdown date validation and civil day math", () => {
  it("validates real calendar dates strictly", () => {
    expect(isValidCivilDate(2026, 12, 25)).toBe(true);
    expect(isValidCivilDate(2028, 2, 29)).toBe(true);
    expect(isValidCivilDate(2026, 2, 29)).toBe(false);
    expect(isValidCivilDate(2026, 2, 30)).toBe(false);
    expect(isValidCivilDate(2026, 4, 31)).toBe(false);
    expect(parseCivilDate("2026-02-30")).toBeNull();
    expect(parseCivilDate("2026-12-25")).toEqual({ year: 2026, month: 12, day: 25 });
  });

  it("computes exact civil day differences across DST 23-hour and 25-hour boundaries", () => {
    expect(civilDayDiff({ year: 2027, month: 3, day: 27 }, { year: 2027, month: 3, day: 29 })).toBe(2);
    expect(civilDayDiff({ year: 2027, month: 10, day: 30 }, { year: 2027, month: 11, day: 1 })).toBe(2);
  });

  it("adds whole calendar months cleanly with end-of-month clamping", () => {
    expect(addCalendarMonths({ year: 2026, month: 12, day: 17 }, 1)).toEqual({ year: 2027, month: 1, day: 17 });
    expect(addCalendarMonths({ year: 2027, month: 1, day: 31 }, 1)).toEqual({ year: 2027, month: 2, day: 28 });
    expect(addCalendarMonths({ year: 2028, month: 1, day: 31 }, 1)).toEqual({ year: 2028, month: 2, day: 29 });
  });
});

describe("readCountdown for fixed instants", () => {
  const christmasLondon: InstantCountdownConfig = {
    kind: "instant",
    unit: "dhms",
    targetMs: Date.UTC(2026, 11, 25, 9, 0, 0),
    zone: "Europe/London",
    name: "Christmas morning",
  };

  it("reports identical remaining time across London, Chicago and Sydney", () => {
    const now = Date.UTC(2026, 11, 24, 8, 59, 59);
    const lon = readCountdown(christmasLondon, now, "Europe/London");
    const chi = readCountdown(christmasLondon, now, "America/Chicago");
    const syd = readCountdown(christmasLondon, now, "Australia/Sydney");

    for (const r of [lon, chi, syd]) {
      expect(r.status).toBe("counting");
      expect(r.cells.map((c) => `${c.formatted} ${c.label}`)).toEqual([
        "1 Day",
        "00 Hours",
        "00 Minutes",
        "01 Second",
      ]);
      expect(r.nextTickMs).toBe(1000);
    }

    expect(lon.targetSummary).toBe("Friday 25 December 2026, 09:00 GMT");
    expect(lon.secondaryTargetSummary).toBeNull();

    expect(chi.targetSummary).toContain("03:00");
    expect(chi.targetSummary).toContain("(your time)");
    expect(chi.secondaryTargetSummary).toBe("09:00 GMT in London");

    expect(syd.targetSummary).toContain("20:00");
    expect(syd.targetSummary).toContain("(your time)");
    expect(syd.secondaryTargetSummary).toBe("09:00 GMT in London");
  });

  it("includes the event weekday and date in secondary caption when viewer and event are on different dates", () => {
    const lateLondon: InstantCountdownConfig = {
      kind: "instant",
      unit: "dhms",
      targetMs: Date.UTC(2026, 11, 24, 22, 0, 0),
      zone: "Europe/London",
      name: "Late show",
    };
    const syd = readCountdown(lateLondon, Date.UTC(2026, 11, 24, 12, 0, 0), "Australia/Sydney");
    expect(syd.targetSummary).toContain("Friday 25 December 2026, 09:00");
    expect(syd.secondaryTargetSummary).toBe("Thursday 24 December, 22:00 GMT in London");
  });

  it("uses ceiling seconds so 500ms left reads 1 second and schedules tick right onto zero", () => {
    const target = Date.UTC(2026, 11, 25, 9, 0, 0);
    const r = readCountdown(christmasLondon, target - 500, "Europe/London");
    expect(r.status).toBe("counting");
    expect(r.cells.map((c) => c.formatted)).toEqual(["0", "00", "00", "01"]);
    expect(r.nextTickMs).toBe(500);
  });

  it("clamps cleanly at zero and never counts up after arrival", () => {
    const atZero = readCountdown(christmasLondon, christmasLondon.targetMs, "Europe/London");
    const after = readCountdown(christmasLondon, christmasLondon.targetMs + 3600_000, "Europe/London");

    for (const r of [atZero, after]) {
      expect(r.status).toBe("concluded");
      expect(r.stamp).toBe("Time's up");
      expect(r.nextTickMs).toBeNull();
      expect(r.cells.map((c) => `${c.formatted} ${c.label}`)).toEqual([
        "0 Days",
        "00 Hours",
        "00 Minutes",
        "00 Seconds",
      ]);
      expect(r.targetSummary).toBe("Concluded Friday 25 December 2026, 09:00 GMT");
      expect(r.tabTitle).toBe("Time's up · Christmas morning | Until");
    }
  });

  it("rolls weeks cleanly at the 7-day boundary in wdhms format", () => {
    const target = Date.UTC(2027, 0, 10, 12, 0, 0);
    const cfg: InstantCountdownConfig = { kind: "instant", unit: "wdhms", targetMs: target, zone: "UTC", name: "" };

    const exactWeek = readCountdown(cfg, target - 7 * 86400_000, "UTC");
    expect(exactWeek.cells.map((c) => `${c.formatted} ${c.label}`)).toEqual([
      "1 Week",
      "0 Days",
      "00 Hours",
      "00 Minutes",
      "00 Seconds",
    ]);
    expect(exactWeek.tabTitle).toBe("1w 0d | Until");

    const oneSecUnder = readCountdown(cfg, target - (7 * 86400_000 - 1000), "UTC");
    expect(oneSecUnder.cells.map((c) => `${c.formatted} ${c.label}`)).toEqual([
      "0 Weeks",
      "6 Days",
      "23 Hours",
      "59 Minutes",
      "59 Seconds",
    ]);
    expect(oneSecUnder.tabTitle).toBe("6d 23h | Until");
  });
});

describe("readCountdown for Just Days", () => {
  const christmasDays: DaysCountdownConfig = {
    kind: "days",
    unit: "d",
    date: { year: 2026, month: 12, day: 25 },
    name: "Christmas",
  };

  it("honours local midnight per viewer time zone", () => {
    // 2026-12-24T22:00Z is 24 Dec in London & Chicago, already 25 Dec (09:00) in Sydney
    const now = Date.UTC(2026, 11, 24, 22, 0, 0);
    const lon = readCountdown(christmasDays, now, "Europe/London");
    const chi = readCountdown(christmasDays, now, "America/Chicago");
    const syd = readCountdown(christmasDays, now, "Australia/Sydney");

    expect(lon.status).toBe("counting");
    expect(lon.cells[0]).toMatchObject({ value: 1, formatted: "1", label: "Day" });
    expect(lon.tabTitle).toBe("1 day · Christmas | Until");

    expect(chi.status).toBe("counting");
    expect(chi.cells[0]).toMatchObject({ value: 1, formatted: "1", label: "Day" });

    expect(syd.status).toBe("today");
    expect(syd.stamp).toBe("Today");
    expect(syd.tabTitle).toBe("Today · Christmas | Until");
  });

  it("counts exact calendar days across UK spring-forward (23h) and autumn-back (25h) days", () => {
    // UK springs forward Sun 28 Mar 2027
    const afterSpring: DaysCountdownConfig = { kind: "days", unit: "d", date: { year: 2027, month: 3, day: 29 }, name: "" };
    const springReading = readCountdown(afterSpring, Date.UTC(2027, 2, 27, 12, 0, 0), "Europe/London");
    expect(springReading.cells[0].value).toBe(2);

    // UK clocks back Sun 31 Oct 2027
    const afterAutumn: DaysCountdownConfig = { kind: "days", unit: "d", date: { year: 2027, month: 11, day: 1 }, name: "" };
    const autumnReading = readCountdown(afterAutumn, Date.UTC(2027, 9, 30, 12, 0, 0), "Europe/London");
    expect(autumnReading.cells[0].value).toBe(2);
  });

  it("stops cleanly at 0 days once the date has passed", () => {
    const past = readCountdown(christmasDays, Date.UTC(2026, 11, 26, 10, 0, 0), "Europe/London");
    expect(past.status).toBe("concluded");
    expect(past.stamp).toBe("Passed");
    expect(past.cells[0]).toMatchObject({ value: 0, formatted: "0", label: "Days" });
    expect(past.targetSummary).toBe("Passed on Friday 25 December 2026");
    expect(past.nextTickMs).toBeNull();
  });
});

describe("builder draft conversions", () => {
  it("creates tomorrow at 09:00 as default and round-trips through CountdownConfig", () => {
    const draft = defaultBuilderDraft(Date.UTC(2026, 11, 17, 13, 15, 0), "Europe/London");
    expect(draft.date).toBe("2026-12-18");
    expect(draft.time).toBe("09:00");
    expect(draft.zone).toBe("Europe/London");

    const cfg = draftToConfig({ ...draft, name: "Launch", unit: "wdhms" });
    expect(cfg).not.toBeNull();
    expect(cfg!.kind).toBe("instant");
    const back = configToDraft(cfg!, "America/Chicago");
    expect(back).toEqual({
      name: "Launch",
      unit: "wdhms",
      date: "2026-12-18",
      time: "09:00",
      seconds: 0,
      zone: "Europe/London",
    });
  });
});

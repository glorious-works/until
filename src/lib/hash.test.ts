import { describe, expect, it } from "vitest";
import { decodeHash, encodeHash } from "./hash";
import type { DaysCountdownConfig, InstantCountdownConfig } from "./countdown";

describe("URL hash codec", () => {
  it("encodes and decodes a full instant countdown ending on an ASCII letter", () => {
    const cfg: InstantCountdownConfig = {
      kind: "instant",
      unit: "dhms",
      targetMs: Date.UTC(2026, 11, 25, 9, 0, 0),
      zone: "Europe/London",
      name: "Summer holiday!",
    };
    const hash = encodeHash(cfg);
    expect(hash).toBe("#t=2026-12-25T09:00Z&z=Europe/London&n=Summer+holiday%21&u=dhms");
    expect(/[a-z]$/.test(hash)).toBe(true);

    const parsed = decodeHash(hash);
    expect(parsed).toEqual({ kind: "valid", config: cfg });
  });

  it("preserves non-zero seconds and drops :00 seconds", () => {
    const withSec: InstantCountdownConfig = {
      kind: "instant",
      unit: "wdhms",
      targetMs: Date.UTC(2027, 5, 1, 14, 30, 45),
      zone: "Australia/Sydney",
      name: "",
    };
    const hash = encodeHash(withSec);
    expect(hash).toBe("#t=2027-06-01T14:30:45Z&z=Australia/Sydney&u=wdhms");
    expect(decodeHash(hash)).toEqual({ kind: "valid", config: withSec });
  });

  it("encodes and decodes Just Days without a time or zone", () => {
    const cfg: DaysCountdownConfig = {
      kind: "days",
      unit: "d",
      date: { year: 2027, month: 7, day: 17 },
      name: "Half term (again)",
    };
    const hash = encodeHash(cfg);
    expect(hash).toBe("#t=2027-07-17&n=Half+term+%28again%29&u=d");
    expect(decodeHash(hash)).toEqual({ kind: "valid", config: cfg });
  });

  it("handles percent-encoded slashes and spaces from external encoders", () => {
    const parsed = decodeHash("#t=2026-12-25T09%3A00Z&z=Europe%2FLondon&n=Big%20Day&u=dhms");
    expect(parsed).toEqual({
      kind: "valid",
      config: {
        kind: "instant",
        unit: "dhms",
        targetMs: Date.UTC(2026, 11, 25, 9, 0, 0),
        zone: "Europe/London",
        name: "Big Day",
      },
    });
  });

  it("returns empty for blank or bare hash", () => {
    expect(decodeHash("")).toEqual({ kind: "empty" });
    expect(decodeHash("#")).toEqual({ kind: "empty" });
    expect(decodeHash("   ")).toEqual({ kind: "empty" });
  });

  it("gracefully rejects malformed hashes and impossible dates", () => {
    expect(decodeHash("#t=not-a-date&u=dhms").kind).toBe("invalid");
    expect(decodeHash("#t=2026-02-30T09:00Z&u=dhms").kind).toBe("invalid");
    expect(decodeHash("#t=2026-02-30&u=d").kind).toBe("invalid");
    expect(decodeHash("#t=2026-12-25&u=dhms").kind).toBe("invalid");
    expect(decodeHash("#t=2026-12-25T09:00Z&u=d").kind).toBe("invalid");
    expect(decodeHash("#u=dhms").kind).toBe("invalid");
    expect(decodeHash("#t=2026-12-25T09:00Z&u=years").kind).toBe("invalid");
    expect(decodeHash("#t=2026-12-25T09:00Z&n=%E0%A4%A&u=dhms").kind).toBe("invalid");
  });

  it("drops an unknown zone cleanly rather than failing a valid UTC instant link", () => {
    const parsed = decodeHash("#t=2026-12-25T09:00Z&z=Mars/Olympus&u=dhms");
    expect(parsed).toEqual({
      kind: "valid",
      config: {
        kind: "instant",
        unit: "dhms",
        targetMs: Date.UTC(2026, 11, 25, 9, 0, 0),
        zone: undefined,
        name: "",
      },
    });
  });

  it("sanitises long names and preserves punctuation safely as plain text", () => {
    const long = "A".repeat(150);
    const hash = encodeHash({ kind: "days", unit: "d", date: { year: 2027, month: 1, day: 1 }, name: long });
    const parsed = decodeHash(hash);
    expect(parsed.kind).toBe("valid");
    if (parsed.kind === "valid") {
      expect(parsed.config.name.length).toBe(100);
    }

    const xss = '<script>alert("x")</script>';
    const xssParsed = decodeHash(encodeHash({ kind: "days", unit: "d", date: { year: 2027, month: 1, day: 1 }, name: xss }));
    expect(xssParsed.kind).toBe("valid");
    if (xssParsed.kind === "valid") {
      expect(xssParsed.config.name).toBe(xss);
    }
  });
});

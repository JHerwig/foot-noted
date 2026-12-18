import { describe, expect, it } from "vitest";
import type { SourceSummary } from "../application/list-sources";
import { FAILURE_REASONS } from "../domain/failure-reason";
import { dateDisplay, failureMessage, formatPageCount, hasOpenSources } from "./source-display";

const source = (overrides: Partial<SourceSummary> = {}): SourceSummary => ({
  id: "id",
  name: "Skript",
  status: "ready",
  pageCount: 3,
  failureReason: null,
  originalDate: null,
  originalDateOrigin: null,
  ...overrides,
});

describe("formatPageCount", () => {
  it("uses the singular for one page and the plural otherwise", () => {
    expect(formatPageCount(1)).toBe("1 Seite");
    expect(formatPageCount(12)).toBe("12 Seiten");
  });

  it("shows nothing while the page count is unknown", () => {
    expect(formatPageCount(null)).toBeNull();
  });
});

describe("dateDisplay", () => {
  it("explains a date from the XMP metadata", () => {
    const display = dateDisplay(
      source({ originalDate: new Date("2023-05-06T07:08:09Z"), originalDateOrigin: "xmp" }),
    );

    expect(display?.text).toBe("06.05.2023");
    expect(display?.explanation).toContain("XMP-Metadaten");
  });

  it("explains a date from the document information as the fallback", () => {
    const display = dateDisplay(
      source({ originalDate: new Date("2024-01-02T03:04:05Z"), originalDateOrigin: "info" }),
    );

    expect(display?.explanation).toContain("älteren PDF-Dateiinformationen");
    expect(display?.explanation).toContain("keine XMP-Metadaten");
  });

  it("does not shift the day with the time zone", () => {
    const display = dateDisplay(
      source({ originalDate: new Date("2024-01-02T23:59:59Z"), originalDateOrigin: "xmp" }),
    );

    expect(display?.text).toBe("02.01.2024");
  });

  it("shows no date when there is none", () => {
    expect(dateDisplay(source())).toBeNull();
    expect(dateDisplay(source({ originalDate: new Date(), originalDateOrigin: null }))).toBeNull();
    expect(dateDisplay(source({ originalDateOrigin: "xmp" }))).toBeNull();
  });
});

describe("failureMessage", () => {
  it("has a message with a next step for every reason", () => {
    for (const reason of FAILURE_REASONS) {
      expect(failureMessage(reason).length).toBeGreaterThan(20);
    }
  });

  it("falls back to the general message for an unknown or missing reason", () => {
    expect(failureMessage("something-new")).toBe(failureMessage("unknown"));
    expect(failureMessage(null)).toBe(failureMessage("unknown"));
  });
});

describe("hasOpenSources", () => {
  it("is true while a source is uploading or processing", () => {
    expect(hasOpenSources([source(), source({ status: "processing" })])).toBe(true);
    expect(hasOpenSources([source({ status: "uploading" })])).toBe(true);
  });

  it("is false when every source is done or there are none", () => {
    expect(hasOpenSources([source(), source({ status: "failed" })])).toBe(false);
    expect(hasOpenSources([])).toBe(false);
  });
});

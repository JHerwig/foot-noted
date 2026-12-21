import { describe, expect, it } from "vitest";
import { isSameQuestion } from "./same-question";

describe("isSameQuestion", () => {
  it("treats identical questions as the same", () => {
    expect(isSameQuestion("Kündigung", "Kündigung")).toBe(true);
  });

  it("ignores case, punctuation and whitespace", () => {
    expect(isSameQuestion("Wie viele Personen wohnen da?", "wie viele personen wohnen da")).toBe(
      true,
    );
    expect(
      isSameQuestion("  Wie   viele\tPersonen wohnen da ?! ", "wie viele personen wohnen da"),
    ).toBe(true);
  });

  it("keeps umlauts and digits significant", () => {
    expect(isSameQuestion("Fälligkeit 2025", "Falligkeit 2025")).toBe(false);
    expect(isSameQuestion("Frist 30 Tage", "Frist 3 Tage")).toBe(false);
  });

  it("detects a rewritten follow-up question", () => {
    expect(isSameQuestion("Und für den Vermieter?", "Kündigungsfrist für den Vermieter")).toBe(
      false,
    );
  });
});

import { describe, expect, it } from "vitest";
import { parseOptionalEmail } from "./email";

describe("parseOptionalEmail", () => {
  it("accepts a valid address and normalises it", () => {
    expect(parseOptionalEmail("  Max.Muster@Example.COM ")).toEqual({
      ok: true,
      email: "max.muster@example.com",
    });
  });

  it.each(["", "   "])("treats %j as removing the address", (raw) => {
    expect(parseOptionalEmail(raw)).toEqual({ ok: true, email: null });
  });

  it.each(["no-at-sign", "a@", "@b.de", "a b@c.de", "a@b"])("rejects %j", (raw) => {
    expect(parseOptionalEmail(raw)).toEqual({ ok: false });
  });

  it("rejects addresses longer than the standard allows", () => {
    expect(parseOptionalEmail(`${"a".repeat(250)}@b.de`)).toEqual({ ok: false });
  });
});

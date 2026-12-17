import { describe, expect, it } from "vitest";
import { UNKNOWN_CLIENT_IP, clientIpFrom } from "./client-ip";

describe("clientIpFrom", () => {
  it("takes the first entry of x-forwarded-for", () => {
    expect(clientIpFrom("203.0.113.7, 10.0.0.1, 10.0.0.2")).toBe("203.0.113.7");
  });

  it("trims spaces", () => {
    expect(clientIpFrom("  203.0.113.7  ")).toBe("203.0.113.7");
  });

  it("falls back to one shared bucket without a header", () => {
    expect(clientIpFrom(null)).toBe(UNKNOWN_CLIENT_IP);
  });

  it("falls back for an empty header", () => {
    expect(clientIpFrom(" , 10.0.0.1")).toBe(UNKNOWN_CLIENT_IP);
  });
});

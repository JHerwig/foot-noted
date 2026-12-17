import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createAesKeyCipher } from "./aes-key-cipher";

const secret = () => randomBytes(32).toString("base64");

describe("aes key cipher", () => {
  it("decrypts what it encrypted", () => {
    const cipher = createAesKeyCipher(secret());

    expect(cipher.decrypt(cipher.encrypt("sk-ant-geheim"))).toBe("sk-ant-geheim");
  });

  it("does not show the key in the ciphertext and differs on every call", () => {
    const cipher = createAesKeyCipher(secret());

    const first = cipher.encrypt("sk-ant-geheim");

    expect(first).not.toContain("geheim");
    expect(cipher.encrypt("sk-ant-geheim")).not.toBe(first);
  });

  it("cannot be read with another secret", () => {
    const ciphertext = createAesKeyCipher(secret()).encrypt("sk-ant-geheim");

    expect(() => createAesKeyCipher(secret()).decrypt(ciphertext)).toThrow();
  });

  it("notices a changed ciphertext", () => {
    const cipher = createAesKeyCipher(secret());
    const parts = cipher.encrypt("sk-ant-geheim").split(".");
    const body = Buffer.from(parts[3] ?? "", "base64");
    body[0] = (body[0] ?? 0) ^ 1;
    parts[3] = body.toString("base64");

    expect(() => cipher.decrypt(parts.join("."))).toThrow();
  });

  it("refuses a ciphertext in an unknown format", () => {
    const cipher = createAesKeyCipher(secret());

    expect(() => cipher.decrypt("v2.a.b.c")).toThrow("Unknown ciphertext format");
    expect(() => cipher.decrypt("v1.a")).toThrow("Unknown ciphertext format");
  });

  it("refuses a secret of the wrong size", () => {
    expect(() => createAesKeyCipher(Buffer.from("zu kurz").toString("base64"))).toThrow("32 bytes");
  });
});

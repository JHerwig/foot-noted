import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import type { KeyCipher } from "../application/api-keys";

const ALGORITHM = "aes-256-gcm";
const KEY_BYTES = 32;
const IV_BYTES = 12;
const FORMAT_VERSION = "v1";
const SEPARATOR = ".";

// AES-256-GCM with a fresh IV per key. The authentication tag makes a changed or foreign
// ciphertext fail instead of decrypting to something else.
export function createAesKeyCipher(secretBase64: string): KeyCipher {
  const secret = Buffer.from(secretBase64, "base64");
  if (secret.length !== KEY_BYTES) {
    throw new Error(`The encryption secret must be ${KEY_BYTES} bytes, base64 encoded`);
  }

  return {
    encrypt(plain) {
      const iv = randomBytes(IV_BYTES);
      const cipher = createCipheriv(ALGORITHM, secret, iv);
      const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
      return [FORMAT_VERSION, iv, cipher.getAuthTag(), body]
        .map((part) => (typeof part === "string" ? part : part.toString("base64")))
        .join(SEPARATOR);
    },

    decrypt(ciphertext) {
      const [version, iv, tag, body] = ciphertext.split(SEPARATOR);
      if (version !== FORMAT_VERSION || !iv || !tag || !body) {
        throw new Error("Unknown ciphertext format");
      }
      const decipher = createDecipheriv(ALGORITHM, secret, Buffer.from(iv, "base64"));
      decipher.setAuthTag(Buffer.from(tag, "base64"));
      return Buffer.concat([
        decipher.update(Buffer.from(body, "base64")),
        decipher.final(),
      ]).toString("utf8");
    },
  };
}

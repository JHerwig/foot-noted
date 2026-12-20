import { describe, expect, it } from "vitest";
import { detectLanguage } from "./language";

const GERMAN =
  "Der Vertrag wird von der Gemeinde mit dem Eigentümer geschlossen und ist nicht übertragbar, wenn die Frist abläuft.";
const ENGLISH =
  "The contract is signed by the city with the owner and it is not transferable, which is the case for this one.";

describe("detectLanguage", () => {
  it("recognizes German", () => {
    expect(detectLanguage(GERMAN)).toBe("german");
  });

  it("recognizes English", () => {
    expect(detectLanguage(ENGLISH)).toBe("english");
  });

  it("decides for the language with more stopwords in a mixed text", () => {
    expect(detectLanguage(`${GERMAN} ${GERMAN} ${ENGLISH}`)).toBe("german");
    expect(detectLanguage(`${ENGLISH} ${ENGLISH} ${GERMAN}`)).toBe("english");
  });

  it("falls back to plain search for other languages and for too little text", () => {
    expect(detectLanguage("Le contrat est signé par la ville avec le propriétaire.")).toBe(
      "simple",
    );
    expect(detectLanguage("")).toBe("simple");
    expect(detectLanguage("der die das")).toBe("simple");
  });
});

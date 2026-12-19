import { describe, expect, it } from "vitest";
import { completeMessage, startMessage } from "./upload-messages";

describe("startMessage", () => {
  it("explains an empty file", () => {
    expect(startMessage({ status: "invalid-file", reason: "empty" }, 20)).toBe(
      "Die Datei ist leer.",
    );
  });

  it("names the size limit", () => {
    expect(startMessage({ status: "invalid-file", reason: "too-large" }, 20)).toBe(
      "Die Datei ist zu groß. Erlaubt sind höchstens 20 MB.",
    );
  });

  it("names what is missing, what is used and how to make room", () => {
    const MB = 1024 * 1024;
    expect(
      startMessage(
        { status: "quota-exceeded", usedBytes: 90 * MB, maxBytes: 100 * MB, missingBytes: 5 * MB },
        20,
      ),
    ).toBe(
      "Dafür fehlen 5 MB Speicher (90 von 100 MB belegt). Lösche Quellen, um Platz zu schaffen.",
    );
  });

  it("covers the remaining outcomes", () => {
    expect(startMessage({ status: "notebook-not-found" }, 20)).toBe(
      "Dieses Notebook gibt es nicht.",
    );
    expect(startMessage({ status: "unavailable" }, 20)).toBe(
      "Der Upload hat gerade nicht geklappt. Bitte versuche es in einem Moment erneut.",
    );
  });
});

describe("completeMessage", () => {
  it("explains every rejection and offers a way forward", () => {
    expect(completeMessage({ status: "rejected", reason: "not-a-pdf" }, 20)).toBe(
      "Das ist kein gültiges PDF. Bitte wähle eine andere Datei.",
    );
    expect(completeMessage({ status: "rejected", reason: "too-large" }, 20)).toBe(
      "Die Datei ist zu groß. Erlaubt sind höchstens 20 MB.",
    );
    expect(completeMessage({ status: "rejected", reason: "missing" }, 20)).toBe(
      "Die Datei ist nicht angekommen. Bitte versuche es erneut.",
    );
    expect(completeMessage({ status: "rejected", reason: "size-mismatch" }, 20)).toBe(
      "Die Datei ist nicht vollständig angekommen. Bitte versuche es erneut.",
    );
  });

  it("covers the remaining outcomes", () => {
    expect(completeMessage({ status: "not-found" }, 20)).toBe("Diese Quelle gibt es nicht mehr.");
    expect(completeMessage({ status: "unavailable" }, 20)).toBe(
      "Der Upload hat gerade nicht geklappt. Bitte versuche es in einem Moment erneut.",
    );
  });
});

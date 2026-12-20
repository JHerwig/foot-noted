import { describe, expect, it } from "vitest";
import {
  reportMessages,
  uploadInOrder,
  uploadingLabel,
  type FileUploadResult,
} from "./upload-queue";

const file = (name: string) => ({ name });

function scripted(results: Record<string, FileUploadResult>) {
  const order: string[] = [];
  const uploadOne = async (f: { name: string }) => {
    order.push(f.name);
    return results[f.name] ?? { status: "uploaded" as const };
  };
  return { order, uploadOne };
}

describe("uploadInOrder", () => {
  it("uploads the files one after the other in the order of the selection", async () => {
    const { order, uploadOne } = scripted({});
    let running = 0;
    let maxRunning = 0;
    const observed = async (f: { name: string }) => {
      running += 1;
      maxRunning = Math.max(maxRunning, running);
      const result = await uploadOne(f);
      running -= 1;
      return result;
    };

    const report = await uploadInOrder([file("a"), file("b"), file("c")], observed);

    expect(order).toEqual(["a", "b", "c"]);
    expect(maxRunning).toBe(1);
    expect(report).toEqual({ failures: [], quota: null });
  });

  it("keeps uploading after a file that failed and names it", async () => {
    const { order, uploadOne } = scripted({
      b: { status: "failed", message: "Das ist kein gültiges PDF." },
    });

    const report = await uploadInOrder([file("a"), file("b"), file("c")], uploadOne);

    expect(order).toEqual(["a", "b", "c"]);
    expect(report.failures).toEqual([{ fileName: "b", message: "Das ist kein gültiges PDF." }]);
    expect(report.quota).toBeNull();
  });

  it("stops at the file that reaches the quota and keeps what was uploaded before", async () => {
    const { order, uploadOne } = scripted({
      b: { status: "quota-exceeded", message: "Dafür fehlen 3 MB Speicher." },
    });

    const report = await uploadInOrder([file("a"), file("b"), file("c"), file("d")], uploadOne);

    expect(order).toEqual(["a", "b"]);
    expect(report.quota).toEqual({ message: "Dafür fehlen 3 MB Speicher.", notUploaded: 3 });
  });

  it("reports earlier file errors together with the quota", async () => {
    const { uploadOne } = scripted({
      a: { status: "failed", message: "Die Datei ist leer." },
      b: { status: "quota-exceeded", message: "Kein Platz mehr." },
    });

    const report = await uploadInOrder([file("a"), file("b")], uploadOne);

    expect(report.failures).toEqual([{ fileName: "a", message: "Die Datei ist leer." }]);
    expect(report.quota).toEqual({ message: "Kein Platz mehr.", notUploaded: 1 });
  });

  it("does nothing for an empty selection", async () => {
    const { order, uploadOne } = scripted({});

    expect(await uploadInOrder([], uploadOne)).toEqual({ failures: [], quota: null });
    expect(order).toEqual([]);
  });
});

describe("reportMessages", () => {
  it("shows the plain message for a single file", () => {
    const report = {
      failures: [{ fileName: "a.pdf", message: "Die Datei ist leer." }],
      quota: null,
    };

    expect(reportMessages(report, 1)).toEqual(["Die Datei ist leer."]);
  });

  it("names the file of every failure in a larger selection", () => {
    const report = {
      failures: [
        { fileName: "a.pdf", message: "Die Datei ist leer." },
        { fileName: "b.pdf", message: "Das ist kein gültiges PDF." },
      ],
      quota: null,
    };

    expect(reportMessages(report, 3)).toEqual([
      "a.pdf: Die Datei ist leer.",
      "b.pdf: Das ist kein gültiges PDF.",
    ]);
  });

  it("tells how many files the quota kept out of a larger selection", () => {
    const report = {
      failures: [],
      quota: { message: "Dafür fehlen 3 MB Speicher.", notUploaded: 2 },
    };

    expect(reportMessages(report, 4)).toEqual([
      "Dafür fehlen 3 MB Speicher. 2 von 4 Dateien wurden nicht hochgeladen.",
    ]);
  });

  it("shows only the quota message when the single file did not fit", () => {
    const report = {
      failures: [],
      quota: { message: "Dafür fehlen 3 MB Speicher.", notUploaded: 1 },
    };

    expect(reportMessages(report, 1)).toEqual(["Dafür fehlen 3 MB Speicher."]);
  });

  it("is empty when everything was uploaded", () => {
    expect(reportMessages({ failures: [], quota: null }, 3)).toEqual([]);
  });
});

describe("progress of a selection", () => {
  it("counts every finished file, also a failed one", async () => {
    const { uploadOne } = scripted({ b: { status: "failed", message: "Die Datei ist leer." } });
    const counts: number[] = [];

    await uploadInOrder([file("a"), file("b"), file("c")], uploadOne, (n) => counts.push(n));

    expect(counts).toEqual([1, 2, 3]);
  });

  it("counts the file that hit the quota and stops there", async () => {
    const { uploadOne } = scripted({ b: { status: "quota-exceeded", message: "Voll." } });
    const counts: number[] = [];

    await uploadInOrder([file("a"), file("b"), file("c")], uploadOne, (n) => counts.push(n));

    expect(counts).toEqual([1, 2]);
  });

  it("shows how many files are through when there are several", () => {
    expect(uploadingLabel(2, 8)).toBe("Wird hochgeladen … (2/8)");
    expect(uploadingLabel(0, 8)).toBe("Wird hochgeladen … (0/8)");
  });

  it("keeps the plain label for a single file", () => {
    expect(uploadingLabel(0, 1)).toBe("Wird hochgeladen …");
  });
});

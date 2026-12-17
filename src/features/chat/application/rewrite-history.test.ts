import { describe, expect, it } from "vitest";
import { createFakeLlm } from "@/test-support/fake-llm";
import { rewriteQuestion } from "./rewrite-question";

const reply = { understood: "Kündigungsfrist für Untermieter", terms: ["Untermieter"] };

describe("rewriteQuestion with a history", () => {
  it("sends the question alone when there is no history", async () => {
    const fake = createFakeLlm([reply]);

    await rewriteQuestion("Wie lang ist die Frist?", { llm: fake.provider }, []);

    expect(fake.requests[0]?.prompt).toBe("Wie lang ist die Frist?");
  });

  it("sends the earlier questions and how they were understood in front of a follow-up", async () => {
    const fake = createFakeLlm([reply]);

    await rewriteQuestion("Und für Untermieter?", { llm: fake.provider }, [
      { question: "Wie lang ist die Frist?", understood: "Kündigungsfrist für Mieter" },
      { question: "Wer kündigt?", understood: "Wer darf kündigen" },
    ]);

    const prompt = fake.requests[0]?.prompt ?? "";
    expect(prompt).toContain(
      "- Wie lang ist die Frist? (verstanden als: Kündigungsfrist für Mieter)",
    );
    expect(prompt.indexOf("Wer kündigt?")).toBeGreaterThan(prompt.indexOf("Wie lang"));
    expect(prompt.endsWith("Neue Frage: Und für Untermieter?")).toBe(true);
    expect(fake.requests[0]?.system).toContain("Folgefrage");
  });
});

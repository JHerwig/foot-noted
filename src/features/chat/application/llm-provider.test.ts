import { describe, expect, it } from "vitest";
import { z } from "zod";
import { parseModelOutput } from "./llm-provider";

const schema = z.object({ terms: z.array(z.string()) });

describe("parseModelOutput", () => {
  it("accepts plain JSON that fits the schema", () => {
    expect(parseModelOutput('{"terms":["a","b"]}', schema)).toEqual({
      ok: true,
      value: { terms: ["a", "b"] },
    });
  });

  it("accepts JSON in a code fence, with or without a language", () => {
    expect(parseModelOutput('```json\n{"terms":["a"]}\n```', schema)).toEqual({
      ok: true,
      value: { terms: ["a"] },
    });
    expect(parseModelOutput('```\n{"terms":[]}\n```', schema)).toEqual({
      ok: true,
      value: { terms: [] },
    });
  });

  it("finds the JSON in a sentence around it", () => {
    expect(parseModelOutput('Hier ist das Ergebnis: {"terms":["x"]} Viel Erfolg.', schema)).toEqual(
      { ok: true, value: { terms: ["x"] } },
    );
  });

  it("rejects text that is not JSON", () => {
    expect(parseModelOutput("Ich kann das nicht.", schema)).toEqual({ ok: false });
    expect(parseModelOutput("", schema)).toEqual({ ok: false });
    expect(parseModelOutput("{ kaputt", schema)).toEqual({ ok: false });
  });

  it("rejects JSON that does not fit the schema", () => {
    expect(parseModelOutput('{"terms":"nope"}', schema)).toEqual({ ok: false });
    expect(parseModelOutput("[1,2]", schema)).toEqual({ ok: false });
  });
});

import { describe, expect, it } from "vitest";
import { parseGroqEnv } from "./env";

describe("parseGroqEnv", () => {
  it("runs without a Groq key, which only means there is no fallback", () => {
    expect(parseGroqEnv({})).toEqual({
      GROQ_API_KEY: undefined,
      GROQ_MODEL: "openai/gpt-oss-120b",
    });
  });

  it("takes the key and the model", () => {
    expect(parseGroqEnv({ GROQ_API_KEY: "k", GROQ_MODEL: "other/model" })).toEqual({
      GROQ_API_KEY: "k",
      GROQ_MODEL: "other/model",
    });
  });

  it("treats empty values from a .env file as not set", () => {
    expect(parseGroqEnv({ GROQ_API_KEY: "", GROQ_MODEL: "" })).toEqual({
      GROQ_API_KEY: undefined,
      GROQ_MODEL: "openai/gpt-oss-120b",
    });
  });
});

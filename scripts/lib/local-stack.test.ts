import { describe, expect, it, vi } from "vitest";
import { runWithLocalStack } from "./local-stack.mjs";

const STATUS = {
  API_URL: "http://127.0.0.1:54321",
  DB_URL: "postgresql://127.0.0.1:54322/postgres",
  PUBLISHABLE_KEY: "public",
  SECRET_KEY: "secret",
};
const CLOUD_ENV = { SUPABASE_URL: "https://abc.supabase.co", OTHER: "kept" };

function fakeStack({ running = false, docker = true, starts = true } = {}) {
  let isRunning = running;
  return {
    status: vi.fn(() => (isRunning ? STATUS : undefined)),
    dockerReachable: vi.fn(() => docker),
    start: vi.fn(() => (isRunning = starts)),
    stop: vi.fn(),
    seedAccount: vi.fn(() => true),
  };
}

describe("runWithLocalStack", () => {
  it("starts a stopped stack, overrides the settings and stops it afterwards", async () => {
    const stack = fakeStack();
    const run = vi.fn(async () => 0);

    await expect(runWithLocalStack({ env: CLOUD_ENV, stack, run })).resolves.toBe(0);

    const localEnv = expect.objectContaining({ SUPABASE_URL: STATUS.API_URL, OTHER: "kept" });
    expect(run).toHaveBeenCalledWith(localEnv);
    expect(stack.seedAccount).toHaveBeenCalledWith(localEnv);
    expect(stack.start).toHaveBeenCalledOnce();
    expect(stack.stop).toHaveBeenCalledOnce();
  });

  it("reuses a running stack and leaves it running", async () => {
    const stack = fakeStack({ running: true });

    await runWithLocalStack({ env: CLOUD_ENV, stack, run: async () => 0 });

    expect(stack.start).not.toHaveBeenCalled();
    expect(stack.stop).not.toHaveBeenCalled();
  });

  it("stops the stack it started when the tests fail", async () => {
    const stack = fakeStack();

    await expect(runWithLocalStack({ env: CLOUD_ENV, stack, run: async () => 1 })).resolves.toBe(1);

    expect(stack.stop).toHaveBeenCalledOnce();
  });

  it("names Docker and runs nothing when Docker is not reachable", async () => {
    const stack = fakeStack({ docker: false });
    const run = vi.fn(async () => 0);

    await expect(runWithLocalStack({ env: CLOUD_ENV, stack, run })).rejects.toThrow("Start Docker");

    expect(run).not.toHaveBeenCalled();
    expect(stack.start).not.toHaveBeenCalled();
  });

  it("runs nothing when the stack does not start", async () => {
    const stack = fakeStack({ starts: false });
    const run = vi.fn(async () => 0);

    await expect(runWithLocalStack({ env: CLOUD_ENV, stack, run })).rejects.toThrow("started");

    expect(run).not.toHaveBeenCalled();
  });

  it("changes and starts nothing in CI", async () => {
    const stack = fakeStack();
    const env = { ...CLOUD_ENV, CI: "true" };
    const run = vi.fn(async () => 0);

    await runWithLocalStack({ env, stack, run });

    expect(run).toHaveBeenCalledWith(env);
    expect(stack.status).not.toHaveBeenCalled();
    expect(stack.start).not.toHaveBeenCalled();
    expect(stack.seedAccount).not.toHaveBeenCalled();
  });
});

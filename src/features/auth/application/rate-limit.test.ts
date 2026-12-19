import { describe, expect, it } from "vitest";
import { RATE_LIMITS } from "../domain/rate-limit";
import { checkLoginAttempt, checkRegistrationAttempt, type RateLimitStore } from "./rate-limit";

const NOW = new Date("2026-12-17T10:00:00Z");

// In-memory store with the same contract as the database one: it records the hit and returns
// every hit of the key that falls into the window.
function fakeStore() {
  const hitsByKey = new Map<string, Date[]>();
  const store: RateLimitStore = {
    async recordHit(key, now, windowMs) {
      const hits = [...(hitsByKey.get(key) ?? []), now];
      hitsByKey.set(key, hits);
      return hits.filter((hit) => hit.getTime() > now.getTime() - windowMs);
    },
  };
  return { store, hitsByKey };
}

const depsFor = (store: RateLimitStore) => ({ store, now: () => NOW, limitScale: 1 });

describe("checkLoginAttempt", () => {
  it("allows attempts below the limits", async () => {
    const { store } = fakeStore();

    const result = await checkLoginAttempt({ ip: "1.1.1.1", username: "alice" }, depsFor(store));

    expect(result).toEqual({ status: "allowed" });
  });

  it("limits attempts per username across different IPs", async () => {
    const { store } = fakeStore();
    for (let attempt = 0; attempt < RATE_LIMITS.loginPerUsername.limit; attempt += 1) {
      await checkLoginAttempt({ ip: `10.0.0.${attempt}`, username: "alice" }, depsFor(store));
    }

    const result = await checkLoginAttempt({ ip: "10.9.9.9", username: "alice" }, depsFor(store));

    expect(result.status).toBe("limited");
  });

  it("raises every limit by the configured scale", async () => {
    const { store } = fakeStore();
    const scaled = { store, now: () => NOW, limitScale: 100 };
    for (let attempt = 0; attempt < RATE_LIMITS.loginPerUsername.limit * 2; attempt += 1) {
      await checkLoginAttempt({ ip: "11.11.11.11", username: "alice" }, scaled);
    }

    const result = await checkLoginAttempt({ ip: "11.11.11.11", username: "alice" }, scaled);

    expect(result).toEqual({ status: "allowed" });
  });

  it("limits attempts per IP across different usernames", async () => {
    const { store } = fakeStore();
    for (let attempt = 0; attempt < RATE_LIMITS.loginPerIp.limit; attempt += 1) {
      await checkLoginAttempt({ ip: "2.2.2.2", username: `user-${attempt}` }, depsFor(store));
    }

    const result = await checkLoginAttempt({ ip: "2.2.2.2", username: "fresh" }, depsFor(store));

    expect(result.status).toBe("limited");
  });

  it("does not count another user's attempts against a name", async () => {
    const { store } = fakeStore();
    for (let attempt = 0; attempt < RATE_LIMITS.loginPerUsername.limit; attempt += 1) {
      await checkLoginAttempt({ ip: `10.0.0.${attempt}`, username: "alice" }, depsFor(store));
    }

    const result = await checkLoginAttempt({ ip: "10.8.8.8", username: "bob" }, depsFor(store));

    expect(result).toEqual({ status: "allowed" });
  });

  it("reports the longest wait of all limits that were hit", async () => {
    const { store } = fakeStore();
    for (let attempt = 0; attempt <= RATE_LIMITS.loginPerUsername.limit; attempt += 1) {
      await checkLoginAttempt({ ip: "3.3.3.3", username: "alice" }, depsFor(store));
    }

    const result = await checkLoginAttempt({ ip: "3.3.3.3", username: "alice" }, depsFor(store));

    expect(result).toEqual({ status: "limited", retryAfterSeconds: expect.any(Number) });
  });

  it("limits by IP only when the username is not a valid name", async () => {
    const { store, hitsByKey } = fakeStore();

    await checkLoginAttempt({ ip: "4.4.4.4", username: "not valid!" }, depsFor(store));

    expect([...hitsByKey.keys()]).toEqual(["login:ip:4.4.4.4"]);
  });

  it("normalises the username so that case and spaces do not give a fresh budget", async () => {
    const { store, hitsByKey } = fakeStore();

    await checkLoginAttempt({ ip: "5.5.5.5", username: "  ALICE " }, depsFor(store));

    expect([...hitsByKey.keys()]).toContain("login:username:alice");
  });

  it("reports unavailable when the store fails, instead of letting the attempt through", async () => {
    const store: RateLimitStore = {
      async recordHit() {
        throw new Error("database down");
      },
    };

    const result = await checkLoginAttempt({ ip: "6.6.6.6", username: "alice" }, depsFor(store));

    expect(result).toEqual({ status: "unavailable" });
  });
});

describe("checkRegistrationAttempt", () => {
  it("limits registrations per IP", async () => {
    const { store } = fakeStore();
    for (let attempt = 0; attempt < RATE_LIMITS.registrationPerIp.limit; attempt += 1) {
      await checkRegistrationAttempt({ ip: "7.7.7.7" }, depsFor(store));
    }

    const result = await checkRegistrationAttempt({ ip: "7.7.7.7" }, depsFor(store));

    expect(result).toEqual({
      status: "limited",
      retryAfterSeconds: expect.any(Number),
    });
  });

  it("keeps registration and login budgets apart", async () => {
    const { store } = fakeStore();
    for (let attempt = 0; attempt < RATE_LIMITS.registrationPerIp.limit; attempt += 1) {
      await checkRegistrationAttempt({ ip: "8.8.8.8" }, depsFor(store));
    }

    const result = await checkLoginAttempt({ ip: "8.8.8.8", username: "alice" }, depsFor(store));

    expect(result).toEqual({ status: "allowed" });
  });

  it("reports unavailable when the store fails", async () => {
    const store: RateLimitStore = {
      async recordHit() {
        throw new Error("database down");
      },
    };

    expect(await checkRegistrationAttempt({ ip: "9.9.9.9" }, depsFor(store))).toEqual({
      status: "unavailable",
    });
  });
});

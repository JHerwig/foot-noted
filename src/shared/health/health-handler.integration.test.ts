import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { createDatabase } from "../db/database";
import { createHealthHandler } from "./health-handler";

const connections: { close: () => Promise<void> }[] = [];
function pingFor(connectionString: string) {
  const connection = createDatabase(connectionString);
  connections.push(connection);
  return async () => {
    await connection.db.execute(sql`select 1`);
  };
}

afterAll(() => Promise.all(connections.map((connection) => connection.close())));

describe("health handler against a real database", () => {
  it("answers 200 and ok when a query succeeds", async () => {
    const response = await createHealthHandler(pingFor(process.env.DATABASE_URL ?? ""))();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it("answers 503 without internal details when the database is unreachable", async () => {
    const secretUrl = "postgresql://secret-user:secret-password@127.0.0.1:1/secret-db";

    const response = await createHealthHandler(pingFor(secretUrl))();
    const body = await response.text();

    expect(response.status).toBe(503);
    expect(JSON.parse(body)).toEqual({ status: "unavailable" });
    expect(body).not.toMatch(/secret|127\.0\.0\.1|ECONNREFUSED/);
  });
});

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

const CONNECT_TIMEOUT_SECONDS = 5;

export function createDatabase(connectionString: string) {
  const client = postgres(connectionString, {
    // Required behind Supabase's transaction pooler, which does not support prepared statements.
    prepare: false,
    // One connection per instance: serverless instances are short-lived and many.
    max: 1,
    connect_timeout: CONNECT_TIMEOUT_SECONDS,
  });
  return { db: drizzle(client), close: () => client.end() };
}

export type Database = ReturnType<typeof createDatabase>["db"];

import { sql } from "drizzle-orm";
import { createDatabase } from "@/shared/db/database";
import { getServerEnv } from "@/shared/config/server-env";
import { createHealthHandler } from "@/shared/health/health-handler";

let database: ReturnType<typeof createDatabase> | undefined;

export const dynamic = "force-dynamic";

export const GET = createHealthHandler(async () => {
  database ??= createDatabase(getServerEnv().DATABASE_URL);
  await database.db.execute(sql`select 1`);
});

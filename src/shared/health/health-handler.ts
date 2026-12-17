import { checkDatabase } from "./check-database";

export function createHealthHandler(ping: () => Promise<void>) {
  return async function GET(): Promise<Response> {
    const health = await checkDatabase({ ping });
    return Response.json(health, {
      status: health.status === "ok" ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    });
  };
}

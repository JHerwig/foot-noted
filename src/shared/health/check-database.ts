export type DatabaseHealth = { status: "ok" } | { status: "unavailable" };

export async function checkDatabase(deps: { ping: () => Promise<void> }): Promise<DatabaseHealth> {
  try {
    await deps.ping();
    return { status: "ok" };
  } catch {
    // The cause may contain connection details, so callers only learn that it failed.
    return { status: "unavailable" };
  }
}

// Vitest global setup of the integration tests: they create and delete accounts and rows, so they
// refuse to run against a remote database, also when started without the wrapper.
import { testDatabaseViolation } from "./local-database.mjs";

export default function requireLocalDatabase() {
  const violation = testDatabaseViolation(process.env);
  if (violation) throw new Error(violation);
}

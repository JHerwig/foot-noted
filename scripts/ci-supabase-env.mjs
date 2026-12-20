// Reads `supabase status -o json` from stdin and prints KEY=value lines in the shape of
// .env.example, ready to be appended to $GITHUB_ENV.
import { readFileSync } from "node:fs";
import { supabaseEnv } from "./lib/supabase-env.mjs";

try {
  const env = supabaseEnv(JSON.parse(readFileSync(0, "utf8")));
  for (const [name, value] of Object.entries(env)) console.log(`${name}=${value}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

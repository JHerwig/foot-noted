// Reads `supabase status -o json` from stdin and prints KEY=value lines in the shape of
// .env.example, ready to be appended to $GITHUB_ENV.
import { readFileSync } from "node:fs";

const status = JSON.parse(readFileSync(0, "utf8"));

// Newer CLI versions report PUBLISHABLE_KEY and SECRET_KEY, older ones ANON_KEY and SERVICE_ROLE_KEY.
const env = {
  SUPABASE_URL: status.API_URL,
  SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY ?? status.ANON_KEY,
  SUPABASE_SECRET_KEY: status.SECRET_KEY ?? status.SERVICE_ROLE_KEY,
  DATABASE_URL: status.DB_URL,
};

for (const [name, value] of Object.entries(env)) {
  if (!value) {
    console.error(`supabase status did not report a value for ${name}`);
    process.exit(1);
  }
  console.log(`${name}=${value}`);
}

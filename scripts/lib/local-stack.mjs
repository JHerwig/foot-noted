// Runs a test command against the local Supabase, whatever .env.local points to (ADR 0015).
import { supabaseEnv } from "./supabase-env.mjs";

const DOCKER_UNREACHABLE =
  "Docker is not reachable. Start Docker (e.g. Docker Desktop) and run the tests again.";

// In CI the workflow starts Supabase and provides the variables itself.
export const usesLocalStack = (env) => !env.CI;

// `stack` is the access to Docker and the Supabase CLI, `run` starts the tests with an
// environment. Returns the exit code of the run; throws if the database cannot be prepared.
export async function runWithLocalStack({ env, stack, run }) {
  if (!usesLocalStack(env)) return run(env);

  let status = stack.status();
  const startsStack = !status;
  if (startsStack && !stack.dockerReachable()) throw new Error(DOCKER_UNREACHABLE);
  try {
    if (startsStack) {
      if (!stack.start()) throw new Error("The local Supabase could not be started.");
      status = stack.status();
      if (!status) throw new Error("The local Supabase does not report its status.");
    }
    const localEnv = { ...env, ...supabaseEnv(status) };
    if (!stack.seedAccount(localEnv)) throw new Error("The E2E account could not be created.");
    return await run(localEnv);
  } finally {
    // A stack that was already running belongs to someone else.
    if (startsStack) stack.stop();
  }
}

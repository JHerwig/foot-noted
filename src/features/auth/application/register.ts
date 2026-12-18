import { z } from "zod";
import { checkPassword } from "../domain/password";
import { loginIdentity, parseUsername, type UsernameFailure } from "../domain/username";
import type { LoginFieldErrors } from "./login-logout";
import type { SessionGateway } from "./session";

export type CreateAccountOutcome = "created" | "username-taken" | "limit-reached" | "unavailable";

// Implemented by the infrastructure layer. Must enforce the limit atomically.
export type AccountGateway = {
  createAccount(
    credentials: { username: string; password: string },
    maxAccounts: number,
  ): Promise<CreateAccountOutcome>;
};

export type RegisterResult =
  | { status: "registered" }
  | { status: "invalid-input"; fieldErrors: LoginFieldErrors }
  | { status: "limit-reached" }
  | { status: "unavailable" };

const USERNAME_MESSAGES: Record<UsernameFailure, string> = {
  "too-short": "Der Benutzername braucht mindestens 3 Zeichen.",
  "too-long": "Der Benutzername darf höchstens 32 Zeichen lang sein.",
  "invalid-characters":
    "Erlaubt sind Kleinbuchstaben, Ziffern, Punkt, Unterstrich und Bindestrich.",
};
const PASSWORD_MESSAGES = {
  "too-short": "Das Passwort braucht mindestens 8 Zeichen.",
  "too-long": "Das Passwort darf höchstens 72 Bytes lang sein.",
} as const;
const USERNAME_TAKEN_MESSAGE = "Dieser Benutzername ist bereits vergeben.";

const inputSchema = z.object({ username: z.string().catch(""), password: z.string().catch("") });

export async function register(
  input: unknown,
  deps: { account: AccountGateway; session: SessionGateway; maxAccounts: number },
): Promise<RegisterResult> {
  const { username: rawUsername, password } = inputSchema.parse(input ?? {});
  const username = parseUsername(rawUsername);
  const passwordCheck = checkPassword(password);

  if (!username.ok || !passwordCheck.ok) {
    return {
      status: "invalid-input",
      fieldErrors: {
        username: username.ok ? undefined : USERNAME_MESSAGES[username.reason],
        password: passwordCheck.ok ? undefined : PASSWORD_MESSAGES[passwordCheck.reason],
      },
    };
  }

  const outcome = await deps.account.createAccount(
    { username: username.username, password },
    deps.maxAccounts,
  );
  if (outcome === "username-taken") {
    return { status: "invalid-input", fieldErrors: { username: USERNAME_TAKEN_MESSAGE } };
  }
  if (outcome === "limit-reached") return { status: "limit-reached" };
  if (outcome === "unavailable") return { status: "unavailable" };

  const signedIn = await deps.session.signIn({
    email: loginIdentity(username.username),
    password,
  });
  return signedIn.ok ? { status: "registered" } : { status: "unavailable" };
}

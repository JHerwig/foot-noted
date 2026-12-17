import { z } from "zod";
import { checkPassword } from "../domain/password";
import { parseOptionalEmail } from "../domain/email";
import { loginIdentity } from "../domain/username";
import type { PasswordAuthenticator, UserGateway } from "./authenticate";

export type ProfileDetails = { email: string | null; isProtected: boolean };

// Implemented by the infrastructure layer, faked in tests. Both act on the signed-in user only.
export type ProfileGateway = {
  getDetails(): Promise<ProfileDetails | null>;
  updateEmail(email: string | null): Promise<"updated" | "unavailable">;
};

export type CredentialGateway = {
  changePassword(newPassword: string): Promise<"changed" | "unavailable">;
};

export type EmailFieldErrors = { email?: string };
export type PasswordFieldErrors = { currentPassword?: string; newPassword?: string };

export type UpdateEmailResult =
  | { status: "updated" }
  | { status: "invalid-input"; fieldErrors: EmailFieldErrors }
  | { status: "protected" }
  | { status: "unavailable" };

export type ChangePasswordResult =
  | { status: "changed" }
  | { status: "invalid-input"; fieldErrors: PasswordFieldErrors }
  | { status: "protected" }
  | { status: "unavailable" };

const EMAIL_INVALID = "Bitte gib eine gültige E-Mail-Adresse ein.";
const CURRENT_REQUIRED = "Bitte gib dein aktuelles Passwort ein.";
const NEW_PASSWORD_UNCHANGED = "Das neue Passwort muss sich vom aktuellen unterscheiden.";
const CURRENT_WRONG = "Das aktuelle Passwort stimmt nicht.";
const NEW_PASSWORD_MESSAGES = {
  "too-short": "Das Passwort braucht mindestens 8 Zeichen.",
  "too-long": "Das Passwort darf höchstens 72 Bytes lang sein.",
} as const;

const emailInput = z.object({ email: z.string().catch("") });
const passwordInput = z.object({
  currentPassword: z.string().catch(""),
  newPassword: z.string().catch(""),
});

export async function updateEmail(
  input: unknown,
  deps: { profile: ProfileGateway },
): Promise<UpdateEmailResult> {
  const { email } = emailInput.parse(input ?? {});
  const parsed = parseOptionalEmail(email);
  if (!parsed.ok) return { status: "invalid-input", fieldErrors: { email: EMAIL_INVALID } };

  const details = await deps.profile.getDetails();
  if (!details) return { status: "unavailable" };
  if (details.isProtected) return { status: "protected" };

  return (await deps.profile.updateEmail(parsed.email)) === "updated"
    ? { status: "updated" }
    : { status: "unavailable" };
}

export async function changePassword(
  input: unknown,
  deps: {
    profile: ProfileGateway;
    users: UserGateway;
    authenticator: PasswordAuthenticator;
    credentials: CredentialGateway;
  },
): Promise<ChangePasswordResult> {
  const { currentPassword, newPassword } = passwordInput.parse(input ?? {});
  const newCheck = checkPassword(newPassword);

  if (currentPassword === "" || !newCheck.ok) {
    return {
      status: "invalid-input",
      fieldErrors: {
        currentPassword: currentPassword === "" ? CURRENT_REQUIRED : undefined,
        newPassword: newCheck.ok ? undefined : NEW_PASSWORD_MESSAGES[newCheck.reason],
      },
    };
  }
  if (currentPassword === newPassword) {
    return { status: "invalid-input", fieldErrors: { newPassword: NEW_PASSWORD_UNCHANGED } };
  }

  const details = await deps.profile.getDetails();
  if (!details) return { status: "unavailable" };
  if (details.isProtected) return { status: "protected" };

  const user = await deps.users.getCurrentUser();
  if (!user) return { status: "unavailable" };

  const verification = await deps.authenticator.authenticate({
    email: loginIdentity(user.username),
    password: currentPassword,
  });
  if (verification === "unavailable") return { status: "unavailable" };
  if (verification === "invalid-credentials") {
    return { status: "invalid-input", fieldErrors: { currentPassword: CURRENT_WRONG } };
  }

  return (await deps.credentials.changePassword(newPassword)) === "changed"
    ? { status: "changed" }
    : { status: "unavailable" };
}

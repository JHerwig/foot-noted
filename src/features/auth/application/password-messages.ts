import { PASSWORD_MIN_LENGTH, type PasswordFailure } from "../domain/password";

// The error stays short. The full requirements are shown in the info button of the field.
export const PASSWORD_MESSAGES: Record<PasswordFailure, string> = {
  "too-short": `Das Passwort braucht mindestens ${PASSWORD_MIN_LENGTH} Zeichen.`,
  "too-long": "Das Passwort ist zu lang.",
};

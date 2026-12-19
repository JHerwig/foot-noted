import { PASSWORD_MAX_BYTES, PASSWORD_MIN_LENGTH } from "../domain/password";

// Shown in the info button inside the field (docs/ui-guidelines.md, "Eingabefelder").
// The password limit is counted in bytes, but users think in characters. For plain letters and
// digits the two are equal, umlauts and emojis take more bytes, which the text says without the term.
export const PASSWORD_REQUIREMENTS = `Mindestens ${PASSWORD_MIN_LENGTH} Zeichen. Höchstens ${PASSWORD_MAX_BYTES} Zeichen. Umlaute und Emojis zählen mehrfach.`;

export const USERNAME_REQUIREMENTS =
  "3 bis 32 Zeichen: Kleinbuchstaben, Ziffern, Punkt, Unterstrich, Bindestrich.";

export const EMAIL_REQUIREMENTS =
  "Optional. Sie wird später für das Zurücksetzen des Passworts gebraucht.";

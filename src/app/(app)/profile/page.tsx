import type { Metadata } from "next";
import {
  ADMIN_DELETE_REASON,
  DeleteAccountDialog,
  EmailForm,
  PasswordForm,
  PROTECTED_DELETE_REASON,
} from "@/features/auth";
import { ApiKeyForm, readKeyStatus } from "@/features/keys";
import { Page } from "@/shared/layout/page";
import { ThemeSwitch } from "@/shared/theme/theme-switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";
import { DisabledButton } from "@/shared/ui/disabled-button";
import { LoadError } from "@/shared/ui/load-error";
import { getProfileGateway, protectPrivateArea } from "../../_lib/session";
import { getKeyDeps } from "../../_lib/keys";
import {
  changePasswordAction,
  deleteAccountAction,
  removeClaudeKeyAction,
  saveClaudeKeyAction,
  updateEmailAction,
} from "./actions";

export const metadata: Metadata = { title: "Profil" };

// Min and max width follow the "Token-Kontingent, Profil" row in docs/design.md.
const PROFILE_CARD_CLASS = "min-w-[min(100%,17.5rem)] max-w-[32.5rem] flex-[1_1_17.5rem]";

const NOT_AVAILABLE_YET = "Diese Funktion ist noch nicht verfügbar.";
const PROVIDERS_PREVIEW_REASON = "Vorschau: Mehrere KI-Provider sind noch nicht verfügbar.";
const PROVIDER_PLANS = [
  "Beliebig viele KI-Provider einrichten",
  "Die Reihenfolge der Provider festlegen",
  "Pro Provider ein Token-Kontingent einstellen",
  "Bei erreichtem Kontingent zum nächsten Provider wechseln",
];

export default async function ProfilePage() {
  const user = await protectPrivateArea();
  const details = (await (await getProfileGateway()).getDetails()) ?? {
    email: null,
    isProtected: false,
  };

  const keyStatus = await readKeyStatus(user.id, "claude", getKeyDeps());

  return (
    <Page title="Profil">
      <div className="flex flex-wrap justify-center gap-4">
        <Card className={PROFILE_CARD_CLASS}>
          <CardHeader>
            <CardTitle>Darstellung</CardTitle>
          </CardHeader>
          <CardContent>
            <ThemeSwitch />
          </CardContent>
        </Card>
        <Card className={PROFILE_CARD_CLASS}>
          <CardHeader>
            <CardTitle>E-Mail-Adresse</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <EmailForm
              action={updateEmailAction}
              email={details.email}
              isProtected={details.isProtected}
            />
            <DisabledButton reason={NOT_AVAILABLE_YET}>E-Mail verifizieren</DisabledButton>
          </CardContent>
        </Card>
        <Card className={PROFILE_CARD_CLASS}>
          <CardHeader>
            <CardTitle>Passwort ändern</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <PasswordForm action={changePasswordAction} isProtected={details.isProtected} />
            <DisabledButton reason={NOT_AVAILABLE_YET}>Passwort zurücksetzen</DisabledButton>
          </CardContent>
        </Card>
        <Card className={PROFILE_CARD_CLASS}>
          <CardHeader>
            <CardTitle>Claude-API-Key</CardTitle>
          </CardHeader>
          <CardContent>
            {keyStatus.status === "unavailable" ? (
              <LoadError>Der gespeicherte Key konnte nicht geladen werden.</LoadError>
            ) : (
              <ApiKeyForm
                providerLabel="Claude"
                hint={keyStatus.status === "set" ? keyStatus.hint : null}
                save={saveClaudeKeyAction}
                remove={removeClaudeKeyAction}
              />
            )}
          </CardContent>
        </Card>
        <Card className={PROFILE_CARD_CLASS}>
          <CardHeader>
            <CardTitle>KI-Provider (Vorschau)</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <ul className="text-muted-foreground flex list-disc flex-col gap-1 pl-5 text-sm">
              {PROVIDER_PLANS.map((plan) => (
                <li key={plan}>{plan}</li>
              ))}
            </ul>
            <DisabledButton reason={PROVIDERS_PREVIEW_REASON}>
              + KI-Provider hinzufügen
            </DisabledButton>
          </CardContent>
        </Card>
        <Card className={PROFILE_CARD_CLASS}>
          <CardHeader>
            <CardTitle>Konto löschen</CardTitle>
          </CardHeader>
          <CardContent>
            <DeleteAccountDialog
              action={deleteAccountAction}
              blockedReason={
                user.role === "admin"
                  ? ADMIN_DELETE_REASON
                  : details.isProtected
                    ? PROTECTED_DELETE_REASON
                    : undefined
              }
            />
          </CardContent>
        </Card>
      </div>
    </Page>
  );
}

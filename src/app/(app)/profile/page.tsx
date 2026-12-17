import type { Metadata } from "next";
import {
  ADMIN_DELETE_REASON,
  DeleteAccountDialog,
  EmailForm,
  PasswordForm,
  PROTECTED_DELETE_REASON,
} from "@/features/auth";
import { Page } from "@/shared/layout/page";
import { ThemeSwitch } from "@/shared/theme/theme-switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";
import { DisabledButton } from "@/shared/ui/disabled-button";
import { getProfileGateway, protectPrivateArea } from "../../_lib/session";
import { changePasswordAction, deleteAccountAction, updateEmailAction } from "./actions";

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
      </div>
      <section
        aria-labelledby="danger-zone-title"
        className="mx-auto flex w-full max-w-[32.5rem] flex-col items-start gap-4 rounded-xl border border-danger p-4"
      >
        <h2 id="danger-zone-title" className="font-heading text-base font-medium text-danger">
          Danger Zone
        </h2>
        <p className="text-sm text-muted-foreground">
          Beim Löschen deines Kontos werden Notebooks, Quellen, Dateien, Verlauf und hinterlegte
          Schlüssel unwiderruflich gelöscht. Dein Benutzername wird danach wieder frei.
        </p>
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
      </section>
    </Page>
  );
}

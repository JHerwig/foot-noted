import type { Metadata } from "next";
import {
  AccessList,
  AccessScopeSettings,
  describeAccesses,
  ProvidersPreview,
} from "@/features/access";
import {
  ADMIN_DELETE_REASON,
  DeleteAccountDialog,
  EmailForm,
  PasswordForm,
  PROTECTED_DELETE_REASON,
} from "@/features/auth";
import { ApiKeyForm, readKeyStatus } from "@/features/keys";
import { ROUTES } from "@/shared/config/routes";
import { Page } from "@/shared/layout/page";
import { HeaderThemeSwitch } from "@/shared/theme/header-theme-switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";
import { DisabledButton } from "@/shared/ui/disabled-button";
import { LoadError } from "@/shared/ui/load-error";
import { getProfileGateway, protectPrivateArea } from "@lib/session";
import { getAccessDeps, getPlanDeps } from "@lib/access";
import { getKeyDeps } from "@lib/keys";
import {
  changeAccessScopeAction,
  changePasswordAction,
  reorderAccessesAction,
  toggleAccessAction,
  deleteAccountAction,
  removeClaudeKeyAction,
  saveClaudeKeyAction,
  updateEmailAction,
} from "./actions";

export const metadata: Metadata = { title: "Profil" };

// Min and max width follow the "Token-Kontingent, Profil" row in docs/design.md.
const PROFILE_CARD_CLASS = "min-w-[min(100%,17.5rem)] max-w-[32.5rem] flex-[1_1_17.5rem]";

const NOT_AVAILABLE_YET = "Diese Funktion ist noch nicht verfügbar.";

export default async function ProfilePage() {
  const user = await protectPrivateArea();
  const details = (await (await getProfileGateway()).getDetails()) ?? {
    email: null,
    isProtected: false,
  };

  const keyDeps = getKeyDeps();
  const keyStatus = await readKeyStatus(user.id, "claude", keyDeps);

  const accesses = await describeAccesses(
    user,
    { hasOwnKey: keyStatus.status === "set" },
    { ...getAccessDeps(), ...getPlanDeps() },
  );

  const scopeSettings =
    user.role === "admin"
      ? await getAccessDeps()
          .settings.read()
          .catch(() => null)
      : null;

  return (
    <Page title="Profil">
      <div className="flex flex-wrap justify-center gap-4">
        <Card className={PROFILE_CARD_CLASS}>
          <CardHeader>
            <CardTitle>Darstellung</CardTitle>
          </CardHeader>
          <CardContent className="flex justify-end">
            <HeaderThemeSwitch />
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
                encryptionReady={keyDeps.cipher !== null}
                hint={keyStatus.status === "set" ? keyStatus.hint : null}
                save={saveClaudeKeyAction}
                remove={removeClaudeKeyAction}
              />
            )}
          </CardContent>
        </Card>
        <Card className={PROFILE_CARD_CLASS}>
          <CardHeader>
            <CardTitle>KI-Anbieter &amp; Keys</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {accesses.status === "unavailable" ? (
              <LoadError>Die KI-Anbieter konnten nicht geladen werden.</LoadError>
            ) : (
              <AccessList
                entries={accesses.entries}
                toggle={toggleAccessAction}
                reorder={reorderAccessesAction}
              />
            )}
            {user.role === "admin" ? (
              scopeSettings ? (
                <AccessScopeSettings
                  settings={scopeSettings}
                  change={changeAccessScopeAction}
                  usersHref={ROUTES.users}
                />
              ) : (
                <LoadError>Die Freigaben konnten nicht geladen werden.</LoadError>
              )
            ) : null}
          </CardContent>
        </Card>
        {user.role === "admin" ? (
          <Card className={PROFILE_CARD_CLASS}>
            <CardHeader>
              <CardTitle>KI-Provider (Vorschau)</CardTitle>
            </CardHeader>
            <CardContent>
              <ProvidersPreview />
            </CardContent>
          </Card>
        ) : null}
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

import type { Metadata } from "next";
import { Page } from "@/shared/layout/page";
import { ThemeSwitch } from "@/shared/theme/theme-switch";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";

export const metadata: Metadata = { title: "Profil" };

// Min and max width follow the "Token-Kontingent, Profil" row in docs/design.md.
const PROFILE_CARD_CLASS = "min-w-[min(100%,17.5rem)] max-w-[32.5rem] flex-[1_1_17.5rem]";

const PLANNED_CARDS = [
  { title: "E-Mail-Adresse", action: "E-Mail verifizieren" },
  { title: "Passwort ändern", action: "Passwort ändern" },
  { title: "Konto löschen", action: "Konto löschen" },
];

export default function ProfilePage() {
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
        {PLANNED_CARDS.map(({ title, action }) => (
          <Card key={title} className={PROFILE_CARD_CLASS}>
            <CardHeader>
              <CardTitle>{title}</CardTitle>
            </CardHeader>
            <CardContent>
              <Button variant="outline" disabled>
                {action}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </Page>
  );
}

import type { Metadata } from "next";
import { Page } from "@/shared/layout/page";
import { ThemeSwitch } from "@/shared/theme/theme-switch";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";

export const metadata: Metadata = { title: "Profil" };

const PLANNED_CARDS = [
  { title: "E-Mail-Adresse", action: "E-Mail verifizieren" },
  { title: "Passwort ändern", action: "Passwort ändern" },
  { title: "Konto löschen", action: "Konto löschen" },
];

export default function ProfilePage() {
  return (
    <Page title="Profil">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,17.5rem),32.5rem))] gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Darstellung</CardTitle>
          </CardHeader>
          <CardContent>
            <ThemeSwitch />
          </CardContent>
        </Card>
        {PLANNED_CARDS.map(({ title, action }) => (
          <Card key={title}>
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

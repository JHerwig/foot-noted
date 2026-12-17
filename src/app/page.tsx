import { ThemeSwitch } from "@/shared/theme/theme-switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 p-4">
      <h1 className="text-2xl">foot-noted</h1>
      <Card>
        <CardHeader>
          <CardTitle>Darstellung</CardTitle>
        </CardHeader>
        <CardContent>
          <ThemeSwitch />
        </CardContent>
      </Card>
    </main>
  );
}

import { Logo } from "@/shared/ui/logo";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";

export function AuthCard({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <Card className="w-full max-w-sm min-w-70">
      <CardHeader>
        <CardTitle>
          <h1 className="flex justify-center">
            <Logo variant="square" />
          </h1>
        </CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

import { LogoutButton } from "@/features/auth";
import { AppShell } from "@/shared/layout/app-shell";
import { LOGOUT_CONTENT } from "@/shared/layout/nav-items";
import { protectPrivateArea } from "../_lib/session";
import { logoutAction } from "./actions";

export default async function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await protectPrivateArea();

  return (
    <AppShell
      isAdmin={user.role === "admin"}
      renderLogout={(className) => (
        <LogoutButton action={logoutAction} className={className}>
          {LOGOUT_CONTENT}
        </LogoutButton>
      )}
    >
      {children}
    </AppShell>
  );
}

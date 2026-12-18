import { LogoutButton } from "@/features/auth";
import { AppShell } from "@/shared/layout/app-shell";
import { LOGOUT_CONTENT } from "@/shared/layout/nav-items";
import { navItemClass } from "@/shared/layout/nav-styles";
import { protectPrivateArea } from "../_lib/session";
import { logoutAction } from "./actions";

export default async function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await protectPrivateArea();

  return (
    <AppShell
      renderLogout={(variant) => (
        <LogoutButton action={logoutAction} className={navItemClass(variant)}>
          {LOGOUT_CONTENT}
        </LogoutButton>
      )}
    >
      {children}
    </AppShell>
  );
}

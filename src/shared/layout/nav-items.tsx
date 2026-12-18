import { BookOpen, CircleUser, LogOut, Users } from "lucide-react";
import { ROUTES } from "@/shared/config/routes";

export const NOTEBOOKS_ITEM = {
  href: ROUTES.notebooks,
  label: "Notebooks",
  icon: <BookOpen aria-hidden className="size-5" />,
};
export const USERS_ITEM = {
  href: ROUTES.users,
  label: "User",
  icon: <Users aria-hidden className="size-5" />,
};
export const PROFILE_ITEM = {
  href: ROUTES.profile,
  label: "Profil",
  icon: <CircleUser aria-hidden className="size-5" />,
};

// Logging out is an action, not a page, so the caller renders it (see AppShell).
export const LOGOUT_CONTENT = (
  <>
    <LogOut aria-hidden className="size-5" />
    <span>Abmelden</span>
  </>
);

export const HEADER_ITEMS = [NOTEBOOKS_ITEM, USERS_ITEM, PROFILE_ITEM];
export const BOTTOM_ITEMS = [PROFILE_ITEM, NOTEBOOKS_ITEM];

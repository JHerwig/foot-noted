import { BookOpen, CircleUser, Info, LogOut, Users } from "lucide-react";
import { ROUTES } from "@/shared/config/routes";

export const NOTEBOOKS_ITEM = {
  href: ROUTES.notebooks,
  label: "Notebooks",
  icon: <BookOpen aria-hidden className="size-5" />,
};
export const USERS_ITEM = {
  href: ROUTES.users,
  label: "Users",
  icon: <Users aria-hidden className="size-5" />,
};
export const PROFILE_ITEM = {
  href: ROUTES.profile,
  label: "Profil",
  icon: <CircleUser aria-hidden className="size-5" />,
};

export const ABOUT_ITEM = {
  href: ROUTES.about,
  label: "Über foot-noted",
  icon: <Info aria-hidden className="size-5" />,
};

// Logging out is an action, not a page, so the caller renders it (see AppShell).
export const LOGOUT_CONTENT = (
  <>
    <LogOut aria-hidden className="size-5" />
    <span>Abmelden</span>
  </>
);

export const HEADER_ITEMS = [NOTEBOOKS_ITEM, USERS_ITEM, PROFILE_ITEM, ABOUT_ITEM];
export const BOTTOM_ITEMS = [PROFILE_ITEM, NOTEBOOKS_ITEM];

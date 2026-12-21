export const ROUTES = {
  register: "/register",
  login: "/login",
  notebooks: "/notebooks",
  notebook: (id: string) => `/notebooks/${encodeURIComponent(id)}`,
  profile: "/profile",
  users: "/users",
  about: "/about",
} as const;

// Segment-wise, so that "/notebooks-archive" does not count as part of "/notebooks".
export function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

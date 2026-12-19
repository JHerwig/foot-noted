import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  createSupabaseCredentialGateway,
  createSupabasePasswordAuthenticator,
  createSupabaseProfileGateway,
  createSupabaseSessionGateway,
  createSupabaseUserGateway,
  getCurrentUser,
  isSecureRequest,
  type CurrentUser,
} from "@/features/auth";
import { ROUTES } from "@/shared/config/routes";
import { getServerEnv } from "@/shared/config/server-env";

export async function sessionConfig() {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  const env = getServerEnv();

  return {
    supabaseUrl: env.SUPABASE_URL,
    publishableKey: env.SUPABASE_PUBLISHABLE_KEY,
    secure: isSecureRequest({
      scheme: null,
      forwardedProto: headerList.get("x-forwarded-proto"),
    }),
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet: { name: string; value: string; options: object }[]) => {
        try {
          for (const { name, value, options } of cookiesToSet)
            cookieStore.set(name, value, options);
        } catch {
          // Server Components cannot write cookies. The proxy refreshes the session on every request.
        }
      },
    },
  };
}

export async function getSessionGateway() {
  return createSupabaseSessionGateway(await sessionConfig());
}

export async function getPasswordAuthenticator() {
  return createSupabasePasswordAuthenticator(await sessionConfig());
}

export async function getProfileGateway() {
  return createSupabaseProfileGateway(await sessionConfig());
}

export async function getCredentialGateway() {
  return createSupabaseCredentialGateway(await sessionConfig());
}

export async function getUserGateway() {
  return createSupabaseUserGateway(await sessionConfig());
}

/**
 * Protects the private area: allows signed-in users only.
 *
 * Redirects to the login when there is no valid session, otherwise returns the current user.
 * Authorization happens here, on the server, for every protected page. The proxy is no boundary.
 */
export async function protectPrivateArea(): Promise<CurrentUser> {
  const user = await getCurrentUser({ users: await getUserGateway() });
  if (!user) redirect(ROUTES.login);
  return user;
}

/**
 * Protects the admin-only area: allows signed-in admins only.
 *
 * Redirects to the login without a session and to the notebook overview for other users.
 */
export async function protectAdminArea(): Promise<CurrentUser> {
  const user = await protectPrivateArea();
  if (user.role !== "admin") redirect(ROUTES.notebooks);
  return user;
}

/**
 * Keeps signed-in users off the login page. This is a convenience redirect, not a security boundary.
 *
 * Redirects to the notebook overview when a valid session exists, otherwise returns.
 */
export async function redirectSignedInUser(): Promise<void> {
  const user = await getCurrentUser({ users: await getUserGateway() });
  if (user) redirect(ROUTES.notebooks);
}

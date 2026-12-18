import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  createSupabaseSessionGateway,
  getCurrentUserId,
  isSecureRequest,
  type SessionGateway,
} from "@/features/auth";
import { ROUTES } from "@/shared/config/routes";
import { getServerEnv } from "@/shared/config/server-env";

export async function getSessionGateway(): Promise<SessionGateway> {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  const env = getServerEnv();

  return createSupabaseSessionGateway({
    supabaseUrl: env.SUPABASE_URL,
    publishableKey: env.SUPABASE_PUBLISHABLE_KEY,
    secure: isSecureRequest({
      scheme: null,
      forwardedProto: headerList.get("x-forwarded-proto"),
    }),
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          for (const { name, value, options } of cookiesToSet)
            cookieStore.set(name, value, options);
        } catch {
          // Server Components cannot write cookies. The proxy refreshes the session on every request.
        }
      },
    },
  });
}

/**
 * Protects the private area: allows signed-in users only.
 *
 * Redirects to the login when there is no valid session, otherwise returns the user id.
 * Authorization happens here, on the server, for every protected page. The proxy is no boundary.
 */
export async function protectPrivateArea(): Promise<string> {
  const userId = await getCurrentUserId({ gateway: await getSessionGateway() });
  if (!userId) redirect(ROUTES.login);
  return userId;
}

/**
 * Keeps signed-in users off the login page. This is a convenience redirect, not a security boundary.
 *
 * Redirects to the notebook overview when a valid session exists, otherwise returns.
 */
export async function redirectSignedInUser(): Promise<void> {
  const userId = await getCurrentUserId({ gateway: await getSessionGateway() });
  if (userId) redirect(ROUTES.notebooks);
}

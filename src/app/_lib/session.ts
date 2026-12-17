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

// Authorization happens here, on the server, for every protected page. The proxy is no boundary.
export async function requireUserId(): Promise<string> {
  const userId = await getCurrentUserId({ gateway: await getSessionGateway() });
  if (!userId) redirect(ROUTES.login);
  return userId;
}

export async function redirectIfSignedIn(): Promise<void> {
  const userId = await getCurrentUserId({ gateway: await getSessionGateway() });
  if (userId) redirect(ROUTES.notebooks);
}

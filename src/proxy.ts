import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSecureRequest, sessionCookieOptions } from "@/features/auth";
import { getServerEnv } from "@/shared/config/server-env";

// Refreshes the session tokens: Server Components cannot write cookies, so an expired access token
// is renewed here and handed on to both the page and the browser. This is not an access check,
// protected pages verify the user themselves.
export async function proxy(request: NextRequest) {
  const env = getServerEnv();
  const secure = isSecureRequest({
    scheme: request.nextUrl.protocol.replace(":", ""),
    forwardedProto: request.headers.get("x-forwarded-proto"),
  });
  let response = NextResponse.next({ request });

  const supabase = createServerClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, { ...options, ...sessionCookieOptions({ secure }) });
        }
      },
    },
  });

  await supabase.auth.getUser();
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

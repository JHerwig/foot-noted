export type SessionCookieOptions = {
  httpOnly: true;
  sameSite: "lax";
  secure: boolean;
  path: "/";
};

// The browser never needs to read the session, so the cookies are HttpOnly. Lax still allows the
// top-level navigation back into the app but blocks cross-site POSTs.
export function sessionCookieOptions({ secure }: { secure: boolean }): SessionCookieOptions {
  return { httpOnly: true, sameSite: "lax", secure, path: "/" };
}

export function isSecureRequest(request: {
  scheme: string | null;
  forwardedProto: string | null;
}): boolean {
  return (request.forwardedProto ?? request.scheme) === "https";
}

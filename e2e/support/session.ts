import { expect, type Page } from "@playwright/test";
import { type Credentials, sessionCookies } from "../../src/test-support/session";

const APP_HOST = "localhost";

// Signs in without the login form: the session is opened through the sign-in of the app and its
// cookies are put into the browser. Only the specs of the login itself use the form.
export async function signInWithoutForm(page: Page, credentials: Credentials): Promise<void> {
  const cookies = await sessionCookies(credentials);
  await page.context().addCookies(
    cookies.map(({ name, value }) => ({
      name,
      value,
      domain: APP_HOST,
      path: "/",
      httpOnly: true,
      sameSite: "Lax" as const,
    })),
  );
  await page.goto("/notebooks");
  await expect(page).toHaveURL(/\/notebooks$/);
}

import { expect, test, type Page } from "@playwright/test";

const WRONG_CREDENTIALS = "Benutzername oder Passwort stimmt nicht.";

async function submitLogin(page: Page, username: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Benutzername").fill(username);
  await page.getByLabel("Passwort").fill(password);
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
}

test("the right credentials sign in", async ({ page }) => {
  await submitLogin(page, "  E2E ", "e2e-password");

  await expect(page).toHaveURL(/\/notebooks$/);
});

test("a wrong password and an unknown user get the same answer", async ({ page }) => {
  await submitLogin(page, "e2e", "not-the-password");
  await expect(page.getByText(WRONG_CREDENTIALS)).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);

  await submitLogin(page, "nobody-by-that-name", "not-the-password");
  await expect(page.getByText(WRONG_CREDENTIALS)).toBeVisible();

  await submitLogin(page, "not a valid name!", "whatever");
  await expect(page.getByText(WRONG_CREDENTIALS)).toBeVisible();
});

test("the username stays in the form after a failed attempt, the password does not", async ({
  page,
}) => {
  await submitLogin(page, "e2e", "not-the-password");
  await expect(page.getByText(WRONG_CREDENTIALS)).toBeVisible();

  await expect(page.getByLabel("Benutzername")).toHaveValue("e2e");
  await expect(page.getByLabel("Passwort")).toHaveValue("");
});

test("a login replayed from a foreign origin is rejected and creates no session", async ({
  page,
  playwright,
  baseURL,
}) => {
  const posted = page.waitForRequest(
    (request) => request.method() === "POST" && request.url().endsWith("/login"),
  );
  await submitLogin(page, "e2e", "e2e-password");
  const original = await posted;
  const headers = original.headers();
  const body = original.postDataBuffer();
  await expect(page).toHaveURL(/\/notebooks$/);

  async function replay(origin: string) {
    const context = await playwright.request.newContext({ baseURL });
    await context.post("/login", { headers: { ...headers, origin }, data: body });
    const cookies = (await context.storageState()).cookies;
    await context.dispose();
    return cookies;
  }

  // The same-origin replay is the control: it proves the captured request is valid on its own.
  expect((await replay(baseURL ?? "")).length).toBeGreaterThan(0);
  expect(await replay("https://evil.example")).toHaveLength(0);
});

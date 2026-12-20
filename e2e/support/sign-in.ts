import type { Page } from "@playwright/test";
import { signInWithoutForm } from "./session";

export async function signIn(page: Page): Promise<void> {
  await signInWithoutForm(page, { username: "e2e", password: "e2e-password" });
}

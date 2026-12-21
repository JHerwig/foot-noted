import { expect, test } from "@playwright/test";
import { createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { insertIndexedSource } from "./support/chat";
import { createNotebook, signIn } from "./support/sources";

test.afterAll(deleteCreatedUsers);

test("an own key without balance offers the next access, and its answer stays after a reload", async ({
  page,
}) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertIndexedSource(
    user,
    notebookId,
    "Alter Vertrag.pdf",
    "Die Kündigungsfrist beträgt drei Monate zum Monatsende.",
    2,
  );
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await page.waitForLoadState("networkidle");

  await page
    .getByLabel("Frage", { exact: true })
    .fill("Wie lang ist die Kündigungsfrist? [Kein-Guthaben]");
  await page.getByRole("button", { name: "Fragen", exact: true }).click();

  await expect(page.getByText(/Guthaben deines KI-Zugangs ist aufgebraucht/)).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);

  await page.getByRole("button", { name: "Mit dem nächsten Zugang erneut versuchen" }).click();

  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByText(/Guthaben deines KI-Zugangs ist aufgebraucht/)).toHaveCount(0);

  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("article")).toHaveCount(1);
});

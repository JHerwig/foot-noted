import { expect, test } from "@playwright/test";
import { createTestUser, deleteCreatedUsers } from "@/test-support/supabase";
import { insertIndexedSource } from "./support/chat";
import { createNotebook, signIn } from "./support/sources";

test.afterAll(deleteCreatedUsers);

test("a user picks an access below the question field, it stays after a reload and a failure offers the next one", async ({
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

  const select = page.getByRole("combobox", { name: "KI-Anbieter" });
  await expect(select).toHaveValue("auto");
  await expect(select.getByRole("option")).toHaveText(["Automatisch", "Cloudflare", "Groq"]);

  await select.selectOption("groq");
  await expect(select).toHaveValue("groq");
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("combobox", { name: "KI-Anbieter" })).toHaveValue("groq");

  await page
    .getByLabel("Frage", { exact: true })
    .fill("Wie lang ist die Kündigungsfrist? [Timeout]");
  await page.getByRole("button", { name: "Fragen", exact: true }).click();

  await expect(page.getByText(/Die KI hat zu lange gebraucht/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Mit dem nächsten Zugang erneut versuchen" }),
  ).toBeVisible();
});

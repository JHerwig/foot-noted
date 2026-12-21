import { expect, test } from "@playwright/test";
import { adminClient, createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { insertPdfSource } from "./support/pdf-files";
import { signIn } from "./support/sign-in";
import { createNotebook } from "./support/sources";

test.afterAll(deleteCreatedUsers);

async function flagsOf(userId: string) {
  const { data } = await adminClient()
    .from("profiles")
    .select("operator_key_approved, is_protected")
    .eq("id", userId)
    .single();
  return data;
}

test("an admin approves, protects and deletes a user", async ({ page }) => {
  const user = await createTestUser();
  await signIn(page);
  await page.goto("/users");
  const row = page.getByRole("listitem").filter({ hasText: user.username });
  await expect(row).toContainText("0 Notebooks");

  await row.getByRole("button", { name: `Freigabe für ${user.username} erteilen` }).click();
  await expect(
    row.getByRole("button", { name: `Freigabe für ${user.username} entziehen` }),
  ).toBeVisible();
  await expect(row.getByRole("img", { name: "freigegeben" })).toBeVisible();
  expect(await flagsOf(user.id)).toMatchObject({ operator_key_approved: true });

  await row.getByRole("button", { name: `${user.username} schützen` }).click();
  await expect(row.getByRole("img", { name: "geschützt" })).toBeVisible();
  await expect(row.getByRole("button", { name: `${user.username} löschen` })).toHaveCount(0);
  expect(await flagsOf(user.id)).toMatchObject({ is_protected: true });

  await row.getByRole("button", { name: `Schutz für ${user.username} aufheben` }).click();
  await expect(row.getByRole("button", { name: `${user.username} löschen` })).toBeVisible();

  await row.getByRole("button", { name: `${user.username} löschen` }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Abbrechen" }).click();
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: `${user.username} löschen` }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "User löschen" }).click();

  await expect(page.getByRole("listitem").filter({ hasText: user.username })).toHaveCount(0);
});

test("the admin cannot be deleted from the list", async ({ page }) => {
  await signIn(page);
  await page.goto("/users");

  const admin = page.getByRole("listitem").filter({ hasText: "Admin" }).first();

  await expect(admin).toBeVisible();
  await expect(admin.getByRole("button", { name: /löschen/ })).toHaveCount(0);
});

test("deleting a user also removes the files in the bucket", async ({ page }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertPdfSource(user, notebookId, "Vertrag.pdf", ["Eine Seite."]);
  const { data: before } = await adminClient().storage.from("sources").list(user.id);
  expect(before).toHaveLength(1);
  await signIn(page);
  await page.goto("/users");
  const row = page.getByRole("listitem").filter({ hasText: user.username });

  await row.getByRole("button", { name: `${user.username} löschen` }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "User löschen" }).click();
  await expect(row).toHaveCount(0);

  await expect
    .poll(async () => (await adminClient().storage.from("sources").list(user.id)).data)
    .toHaveLength(0);
});

test("an admin opens the notebooks of a user and deletes one with its files", async ({ page }) => {
  const user = await createTestUser();
  const kept = await createNotebook(user, "Geheimer Name");
  const gone = await createNotebook(user, "Wird gelöscht");
  await insertPdfSource(user, kept, "Vertrauliches.pdf", ["Eine Seite."]);
  await insertPdfSource(user, gone, "Weg.pdf", ["Eine Seite."]);
  await signIn(page);
  await page.goto("/users");
  const row = page.getByRole("listitem").filter({ hasText: user.username }).first();

  await row.getByRole("button", { name: `Notebooks von ${user.username} anzeigen` }).click();

  const notebooks = row.getByRole("list", { name: `Notebooks von ${user.username}` });
  await expect(notebooks.getByRole("listitem")).toHaveCount(2);
  await expect(notebooks).toContainText("1 Quelle");
  await expect(row).not.toContainText("Geheimer Name");
  await expect(row).not.toContainText("Vertrauliches.pdf");

  await notebooks.getByRole("button", { name: `Notebook 2 von ${user.username} löschen` }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Notebook löschen" }).click();

  await expect(notebooks.getByRole("listitem")).toHaveCount(1);
  await expect(row).toContainText("1 Notebook");
  const { data: left } = await adminClient().from("notebooks").select("id").eq("owner_id", user.id);
  expect(left?.map((notebook) => notebook.id)).toEqual([kept]);
  const files = adminClient().storage.from("sources");
  await expect.poll(async () => (await files.list(`${user.id}/${gone}`)).data).toHaveLength(0);
  expect((await files.list(`${user.id}/${kept}`)).data).toHaveLength(1);
});

test("an admin has no notebook rows to open", async ({ page }) => {
  await signIn(page);
  await page.goto("/users");

  const admin = page.getByRole("listitem").filter({ hasText: "Admin" }).first();

  await expect(admin).toBeVisible();
  await expect(admin.getByRole("button", { name: /Notebooks von/ })).toHaveCount(0);
});

test("an admin filters the user list and the filter survives a reload", async ({ page }) => {
  const user = await createTestUser();
  await signIn(page);
  await page.goto("/users");

  await page.getByRole("searchbox", { name: "Nickname" }).fill(user.username);

  const list = page.getByRole("list", { name: "User", exact: true });
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByText(/^1 von \d+ Usern$/)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`q=${user.username}`));
  await page.reload();
  await expect(page.getByRole("searchbox", { name: "Nickname" })).toHaveValue(user.username);
  await expect(list.getByRole("listitem")).toHaveCount(1);

  await page.getByRole("combobox", { name: "Freigegeben" }).selectOption("yes");
  await expect(page.getByText("Kein User passt zu den Filtern.")).toBeVisible();
  await page.getByRole("button", { name: "Filter zurücksetzen" }).click();
  await expect(page.getByRole("searchbox", { name: "Nickname" })).toHaveValue("");
  await expect(page).not.toHaveURL(/q=/);
});

test("an admin sorts the user list, the sorting is in the URL and the controls are touchable", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/users?sort=storage&dir=desc&page=nonsense");

  await expect(
    page.getByRole("button", { name: "Speicher sortieren, aktuell absteigend" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /^Nickname sortieren/ }).click();
  await expect(page).toHaveURL(/\/users$/);

  const controls = [
    page.getByRole("searchbox", { name: "Nickname" }),
    page.getByRole("combobox", { name: "Freigegeben" }),
    page.getByRole("combobox", { name: "Geschützt" }),
    ...(await page.getByRole("group", { name: "User sortieren" }).getByRole("button").all()),
  ];
  for (const control of controls) {
    expect((await control.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
});

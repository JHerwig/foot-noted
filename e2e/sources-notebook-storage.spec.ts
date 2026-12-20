import { expect, test } from "@playwright/test";
import { createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { createNotebook, insertSource, openSources, signIn, visible } from "./support/sources";

test.afterAll(deleteCreatedUsers);

const MEGABYTE = 1024 * 1024;
// A size that is exact in binary, so the figures are not shifted by rounding up to one decimal.
const OTHER_NOTEBOOK_BYTES = 2.5 * MEGABYTE;

test("a notebook shows only its own storage and what is left of the quota for it", async ({
  page,
  isMobile,
}) => {
  const user = await createTestUser();
  const first = await createNotebook(user, "Erstes");
  const second = await createNotebook(user, "Zweites");
  await insertSource(user, first, { name: "Gross.pdf", size_bytes: OTHER_NOTEBOOK_BYTES });
  await signIn(page, user);

  await page.goto(`/notebooks/${second}`);
  await openSources(page, isMobile);
  await expect(visible(page, "0 MB von 97,5 MB belegt")).toBeVisible();

  await page.goto(`/notebooks/${first}`);
  await openSources(page, isMobile);
  await expect(visible(page, "2,5 MB von 100 MB belegt")).toBeVisible();
});

test("the notebooks of another user do not change the shown storage", async ({
  page,
  isMobile,
}) => {
  const user = await createTestUser();
  const stranger = await createTestUser();
  const own = await createNotebook(user);
  const foreign = await createNotebook(stranger);
  await insertSource(stranger, foreign, { name: "Fremd.pdf", size_bytes: 50 * MEGABYTE });
  await signIn(page, user);

  await page.goto(`/notebooks/${own}`);
  await openSources(page, isMobile);

  await expect(visible(page, "0 MB von 100 MB belegt")).toBeVisible();
});

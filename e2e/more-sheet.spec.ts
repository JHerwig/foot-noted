import { expect, test } from "@playwright/test";
import { signIn } from "./support/sign-in";

const SMALL_PHONE = { width: 360, height: 640 };

test.describe("the more sheet on a small phone", () => {
  test.use({ viewport: SMALL_PHONE });
  test.beforeEach(({ isMobile }) => {
    test.skip(!isMobile, "The sheet only exists on small screens");
  });

  test("ends above the footer instead of covering it", async ({ page }) => {
    await signIn(page);
    const footerBox = await page
      .getByRole("navigation", { name: "Hauptnavigation" })
      .filter({ visible: true })
      .boundingBox();
    expect(footerBox).not.toBeNull();

    await page.getByRole("button", { name: "Mehr" }).click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toBeVisible();

    // The sheet slides in, so its final position is only reached after the animation.
    await expect
      .poll(async () => {
        const box = await sheet.boundingBox();
        return box ? box.y + box.height : null;
      })
      .toBeLessThanOrEqual(footerBox!.y + 1);
  });

  test("nothing of the sheet sits where the more button is, so a second tap only closes it", async ({
    page,
  }) => {
    await signIn(page);
    const more = page.getByRole("button", { name: "Mehr" });
    const box = await more.boundingBox();
    expect(box).not.toBeNull();
    const x = box!.x + box!.width / 2;
    const y = box!.y + box!.height / 2;

    await more.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(
          ({ pointX, pointY }) =>
            document.elementFromPoint(pointX, pointY)?.closest("[role=dialog]") != null,
          { pointX: x, pointY: y },
        ),
      )
      .toBe(false);

    await page.touchscreen.tap(x, y);
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page).toHaveURL(/\/notebooks$/);
  });

  test("a footer entry stays usable while the sheet is open and closes it", async ({ page }) => {
    await signIn(page);
    await page.getByRole("button", { name: "Mehr" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();

    await page
      .getByRole("navigation", { name: "Hauptnavigation" })
      .filter({ visible: true })
      .getByRole("link", { name: "Profil" })
      .click();

    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.getByRole("dialog")).toBeHidden();
  });

  test("Escape and a tap on the page above the sheet close it", async ({ page }) => {
    await signIn(page);
    const more = page.getByRole("button", { name: "Mehr" });

    await more.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();

    await more.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.touchscreen.tap(SMALL_PHONE.width / 2, 20);
    await expect(page.getByRole("dialog")).toBeHidden();
  });
});

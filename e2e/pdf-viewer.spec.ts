import { expect, test } from "@playwright/test";
import { createTestUser, deleteCreatedUsers } from "../src/test-support/supabase";
import { createNotebook, signIn } from "./support/sources";
import { insertPdfSource } from "./support/pdf-files";

test.afterAll(deleteCreatedUsers);

const PAGES = [
  "Erste Seite mit dem Einleitungstext des Vertrags.",
  "Zweite Seite mit der Kündigungsfrist von drei Monaten.",
  "Dritte Seite mit den Schlussbestimmungen.",
];

async function openNotebook(page: import("@playwright/test").Page) {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  const sourceId = await insertPdfSource(user, notebookId, "Mietvertrag.pdf", PAGES);
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await page.waitForLoadState("networkidle");
  return { user, notebookId, sourceId };
}

test("a source opens in the viewer and its pages can be reached", async ({ page }) => {
  await openNotebook(page);
  const viewer = page.getByRole("complementary", { name: "PDF-Viewer" });
  if (test.info().project.name === "mobile") {
    await page.getByRole("button", { name: /Quellen/ }).click();
  }

  await page.getByRole("button", { name: "Mietvertrag.pdf", exact: true }).click();

  await expect(viewer.getByText("Erste Seite mit dem Einleitungstext")).toBeVisible();
  await viewer.getByRole("button", { name: "Nächste Seite" }).click();
  await expect(viewer.getByText("Zweite Seite mit der Kündigungsfrist")).toBeVisible();
  await viewer.getByLabel("Seite", { exact: true }).fill("3");
  await viewer.getByLabel("Seite", { exact: true }).press("Enter");
  await expect(viewer.getByText("Dritte Seite mit den Schlussbestimmungen")).toBeVisible();
  await expect(viewer.getByRole("button", { name: "Nächste Seite" })).toBeDisabled();
  await viewer.getByLabel("Seite", { exact: true }).fill("99");
  await viewer.getByLabel("Seite", { exact: true }).press("Enter");
  await expect(viewer.getByLabel("Seite", { exact: true })).toHaveValue("3");
});

test("on a phone the viewer takes the whole screen and goes back to the history", async ({
  page,
}) => {
  test.skip(test.info().project.name !== "mobile", "phone layout only");
  await openNotebook(page);

  await page.getByRole("button", { name: /Quellen/ }).click();
  await page.getByRole("button", { name: "Mietvertrag.pdf", exact: true }).click();
  const viewer = page.getByRole("complementary", { name: "PDF-Viewer" });
  await expect(viewer.getByText("Erste Seite mit dem Einleitungstext")).toBeVisible();
  const box = await viewer.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(page.viewportSize()?.width ?? 0);

  await viewer.getByRole("button", { name: "Zurück zum Verlauf" }).click();

  await expect(viewer).toBeHidden();
  await expect(page.getByRole("region", { name: "Verlauf" })).toBeVisible();
});

test("the file of a source is only handed to its owner", async ({ page, request, browser }) => {
  const { sourceId } = await openNotebook(page);

  const own = await page.request.get(`/api/sources/${sourceId}/file`);
  expect(own.status()).toBe(200);
  expect(own.headers()["content-type"]).toBe("application/pdf");
  expect(own.headers()["cache-control"]).toContain("no-store");
  expect((await own.body()).subarray(0, 5).toString()).toBe("%PDF-");

  const anonymous = await request.get(`/api/sources/${sourceId}/file`);
  expect(anonymous.status()).toBe(401);

  const stranger = await createTestUser();
  const strangerContext = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  const strangerPage = await strangerContext.newPage();
  await signIn(strangerPage, stranger);
  const foreign = await strangerPage.request.get(`/api/sources/${sourceId}/file`);
  expect(foreign.status()).toBe(404);
  await strangerContext.close();

  const notAnId = await page.request.get("/api/sources/nicht-eine-id/file");
  expect(notAnId.status()).toBe(404);
});

test("a source with a single page shows no page navigation", async ({ page }) => {
  const user = await createTestUser();
  const notebookId = await createNotebook(user);
  await insertPdfSource(user, notebookId, "Kurz.pdf", ["Die einzige Seite des Vertrags."]);
  await signIn(page, user);
  await page.goto(`/notebooks/${notebookId}`);
  await page.waitForLoadState("networkidle");
  if (test.info().project.name === "mobile") {
    await page.getByRole("button", { name: /Quellen/ }).click();
  }

  await page.getByRole("button", { name: "Kurz.pdf", exact: true }).click();

  const viewer = page.getByRole("complementary", { name: "PDF-Viewer" });
  await expect(viewer.getByText("Die einzige Seite des Vertrags.")).toBeVisible();
  await expect(viewer.getByRole("button", { name: "Nächste Seite" })).toHaveCount(0);
  await expect(viewer.getByLabel("Seite", { exact: true })).toHaveCount(0);
});

test("on a phone the page comes first, then the centred navigation and the way back", async ({
  page,
}) => {
  test.skip(test.info().project.name !== "mobile", "phone layout only");
  await openNotebook(page);
  await page.getByRole("button", { name: /Quellen/ }).click();
  await page.getByRole("button", { name: "Mietvertrag.pdf", exact: true }).click();
  const viewer = page.getByRole("complementary", { name: "PDF-Viewer" });
  await expect(viewer.getByText("Erste Seite mit dem Einleitungstext")).toBeVisible();

  const content = await viewer.getByText("Erste Seite mit dem Einleitungstext").boundingBox();
  const previous = await viewer.getByRole("button", { name: "Vorherige Seite" }).boundingBox();
  const next = await viewer.getByRole("button", { name: "Nächste Seite" }).boundingBox();
  const back = await viewer.getByRole("button", { name: "Zurück zum Verlauf" }).boundingBox();
  const title = await viewer.getByRole("heading", { name: "Mietvertrag.pdf" }).boundingBox();

  expect(content!.y).toBeLessThan(previous!.y);
  expect(previous!.y).toBeLessThan(back!.y);
  expect(back!.y).toBeGreaterThanOrEqual(previous!.y + previous!.height);
  expect(title!.y).toBeGreaterThanOrEqual(previous!.y + previous!.height);
  const centre = (previous!.x + next!.x + next!.width) / 2;
  expect(Math.abs(centre - (page.viewportSize()?.width ?? 0) / 2)).toBeLessThanOrEqual(2);
});

test("on a phone a swipe to the left or right turns the page", async ({ page, context }) => {
  test.skip(test.info().project.name !== "mobile", "touch only");
  await openNotebook(page);
  await page.getByRole("button", { name: /Quellen/ }).click();
  await page.getByRole("button", { name: "Mietvertrag.pdf", exact: true }).click();
  const viewer = page.getByRole("complementary", { name: "PDF-Viewer" });
  await expect(viewer.getByText("Erste Seite mit dem Einleitungstext")).toBeVisible();
  const box = await viewer.getByText("Erste Seite mit dem Einleitungstext").boundingBox();
  const y = (box?.y ?? 0) + 20;
  const session = await context.newCDPSession(page);
  const swipe = async (fromX: number, toX: number) => {
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: fromX, y }],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: (fromX + toX) / 2, y }],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: toX, y }],
    });
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  const width = page.viewportSize()?.width ?? 0;

  await swipe(width - 40, 40);
  await expect(viewer.getByText("Zweite Seite mit der Kündigungsfrist")).toBeVisible();
  await swipe(40, width - 40);
  await expect(viewer.getByText("Erste Seite mit dem Einleitungstext")).toBeVisible();
});

test("the zoom buttons and the slider enlarge the page, which then scrolls", async ({ page }) => {
  await openNotebook(page);
  if (test.info().project.name === "mobile") {
    await page.getByRole("button", { name: /Quellen/ }).click();
  }
  await page.getByRole("button", { name: "Mietvertrag.pdf", exact: true }).click();
  const viewer = page.getByRole("complementary", { name: "PDF-Viewer" });
  const sheet = viewer.locator(".react-pdf__Page");
  await expect(viewer.getByText("Erste Seite mit dem Einleitungstext")).toBeVisible();
  const width = async () => (await sheet.boundingBox())?.width ?? 0;
  const scrolls = () =>
    sheet.evaluate((element) => {
      const container = element.closest(".overflow-auto");
      return container ? container.scrollWidth > container.clientWidth : false;
    });
  const base = await width();
  await expect(viewer.getByText("100 %")).toBeVisible();
  await expect(viewer.getByRole("button", { name: "Verkleinern" })).toBeDisabled();
  expect(await scrolls()).toBe(false);

  await viewer.getByRole("button", { name: "Vergrößern" }).click();
  await viewer.getByRole("button", { name: "Vergrößern" }).click();

  await expect(viewer.getByText("150 %")).toBeVisible();
  await expect.poll(width).toBeGreaterThan(base * 1.45);
  await expect.poll(width).toBeLessThan(base * 1.55);
  expect(await scrolls()).toBe(true);

  await viewer.getByRole("slider", { name: "Zoom" }).focus();
  await viewer.getByRole("slider", { name: "Zoom" }).press("End");

  await expect(viewer.getByText("300 %")).toBeVisible();
  await expect(viewer.getByRole("button", { name: "Vergrößern" })).toBeDisabled();
  await expect.poll(width).toBeGreaterThan(base * 2.9);

  await viewer.getByRole("button", { name: "Verkleinern" }).click();
  await expect(viewer.getByText("275 %")).toBeVisible();
});

test("the mouse wheel over the page zooms by one step around the pointer", async ({ page }) => {
  test.skip(test.info().project.name === "mobile", "mouse only");
  await openNotebook(page);
  await page.getByRole("button", { name: "Mietvertrag.pdf", exact: true }).click();
  const viewer = page.getByRole("complementary", { name: "PDF-Viewer" });
  const sheet = viewer.locator(".react-pdf__Page");
  await expect(viewer.getByText("Erste Seite mit dem Einleitungstext")).toBeVisible();
  const box = await sheet.boundingBox();
  const scrollLeft = () =>
    sheet.evaluate((element) => element.closest(".overflow-auto")?.scrollLeft ?? 0);
  await page.mouse.move((box?.x ?? 0) + (box?.width ?? 0) * 0.75, (box?.y ?? 0) + 40);

  await page.mouse.wheel(0, -100);
  await expect(viewer.getByText("125 %")).toBeVisible();
  await page.mouse.wheel(0, -100);
  await expect(viewer.getByText("150 %")).toBeVisible();
  // The spot under the pointer stays where it was, so the page scrolled to the right.
  await expect.poll(scrollLeft).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  await page.mouse.wheel(0, 100);
  await expect(viewer.getByText("125 %")).toBeVisible();
  await page.mouse.wheel(0, 100);
  await expect(viewer.getByText("100 %")).toBeVisible();
  await page.mouse.wheel(0, 100);
  await expect(viewer.getByText("100 %")).toBeVisible();
});

test("a zoomed page is dragged with the pressed mouse button, a page at 100 % is not", async ({
  page,
}) => {
  test.skip(test.info().project.name === "mobile", "mouse only");
  await openNotebook(page);
  await page.getByRole("button", { name: "Mietvertrag.pdf", exact: true }).click();
  const viewer = page.getByRole("complementary", { name: "PDF-Viewer" });
  const sheet = viewer.locator(".react-pdf__Page");
  await expect(viewer.getByText("Erste Seite mit dem Einleitungstext")).toBeVisible();
  const scroll = () =>
    sheet.evaluate((element) => {
      const container = element.closest(".overflow-auto");
      return { left: container?.scrollLeft ?? 0, top: container?.scrollTop ?? 0 };
    });
  const cursor = () =>
    sheet.evaluate((element) => getComputedStyle(element.closest(".overflow-auto")!).cursor);
  const box = await sheet.boundingBox();
  const start = { x: (box?.x ?? 0) + (box?.width ?? 0) * 0.6, y: (box?.y ?? 0) + 60 };

  expect(await cursor()).not.toBe("grab");
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x - 60, start.y - 40, { steps: 4 });
  await page.mouse.up();
  expect(await scroll()).toEqual({ left: 0, top: 0 });

  await viewer.getByRole("slider", { name: "Zoom" }).focus();
  await viewer.getByRole("slider", { name: "Zoom" }).press("End");
  await expect(viewer.getByText("300 %")).toBeVisible();
  await expect.poll(cursor).toBe("grab");
  // The scroll position of the zoom settles within a few frames, the drag starts after that.
  await page.evaluate(async () => {
    for (let frame = 0; frame < 30; frame += 1) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  });
  const before = await scroll();
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x - 60, start.y + 40, { steps: 4 });
  expect(await cursor()).toBe("grabbing");
  await page.mouse.up();

  const after = await scroll();
  expect(Math.round(after.left - before.left)).toBe(60);
  expect(Math.round(before.top - after.top)).toBe(40);
  await page.mouse.down();
  await page.mouse.move(start.x + 1500, start.y + 1500, { steps: 4 });
  await page.mouse.up();
  expect(await scroll()).toEqual({ left: 0, top: 0 });
});

test("on a phone two fingers zoom the page, and neither they nor a zoomed page turn it", async ({
  page,
  context,
}) => {
  test.skip(test.info().project.name !== "mobile", "touch only");
  await openNotebook(page);
  await page.getByRole("button", { name: /Quellen/ }).click();
  await page.getByRole("button", { name: "Mietvertrag.pdf", exact: true }).click();
  const viewer = page.getByRole("complementary", { name: "PDF-Viewer" });
  const sheet = viewer.locator(".react-pdf__Page");
  await expect(viewer.getByText("Erste Seite mit dem Einleitungstext")).toBeVisible();
  const box = await sheet.boundingBox();
  const centre = { x: (box?.x ?? 0) + (box?.width ?? 0) / 2, y: (box?.y ?? 0) + 60 };
  const session = await context.newCDPSession(page);
  const send = (
    type: "touchStart" | "touchMove" | "touchEnd",
    points: { x: number; y: number; id: number }[],
  ) => session.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  const fingers = (gap: number, shift = 0) => [
    { x: centre.x + shift - gap / 2, y: centre.y, id: 1 },
    { x: centre.x + shift + gap / 2, y: centre.y, id: 2 },
  ];
  const twoFingers = async (from: number, to: number, shift: [number, number] = [0, 0]) => {
    await send("touchStart", fingers(from, shift[0]));
    for (const progress of [0.25, 0.5, 0.75, 1]) {
      await send(
        "touchMove",
        fingers(from + (to - from) * progress, shift[0] + (shift[1] - shift[0]) * progress),
      );
    }
    await send("touchEnd", []);
  };
  const stillOnTheFirstPage = async () => {
    await page.evaluate(async () => {
      for (let frame = 0; frame < 20; frame += 1) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
    });
    await expect(viewer.getByLabel("Seite", { exact: true })).toHaveValue("1");
  };

  await twoFingers(100, 100, [0, -150]);
  await stillOnTheFirstPage();
  await expect(viewer.getByText("100 %")).toBeVisible();

  await twoFingers(100, 200);
  await expect(viewer.getByText("200 %")).toBeVisible();
  await expect(viewer.getByRole("slider", { name: "Zoom" })).toHaveValue("200");

  await send("touchStart", [{ x: centre.x + 100, y: centre.y, id: 1 }]);
  await send("touchMove", [{ x: centre.x - 20, y: centre.y, id: 1 }]);
  await send("touchMove", [{ x: centre.x - 100, y: centre.y, id: 1 }]);
  await send("touchEnd", []);
  await stillOnTheFirstPage();

  await twoFingers(200, 100);
  await expect(viewer.getByText("100 %")).toBeVisible();
});

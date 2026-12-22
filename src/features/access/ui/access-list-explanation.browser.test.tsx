import "@/app/globals.css";
import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { AccessList } from "./access-list";

describe("AccessList explanation", () => {
  it("says that the checkbox switches a provider on or off", async () => {
    await render(
      <AccessList
        entries={[{ access: "groq", usable: true, active: true }]}
        toggle={vi.fn().mockResolvedValue({})}
      />,
    );

    await expect
      .element(page.getByText("Der Haken schaltet einen Anbieter ein oder aus", { exact: false }))
      .toBeVisible();
  });
});

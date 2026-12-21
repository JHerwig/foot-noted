import "@/app/globals.css";
import { describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { ApiKeyForm } from "./api-key-form";

const NOT_SET_UP = "Verschlüsselung ist nicht eingerichtet";

async function show(props: { hint?: string | null; encryptionReady?: boolean } = {}) {
  const save = vi.fn().mockResolvedValue({});
  const remove = vi.fn().mockResolvedValue({});
  await render(
    <ApiKeyForm
      providerLabel="Claude"
      hint={props.hint ?? null}
      encryptionReady={props.encryptionReady}
      save={save}
      remove={remove}
    />,
  );
  return { save, remove };
}

describe("ApiKeyForm without an encryption secret", () => {
  it("explains why keys cannot be stored", async () => {
    await show({ encryptionReady: false });

    await expect.element(page.getByText(NOT_SET_UP, { exact: false })).toBeVisible();
  });

  it("disables the field and the button, and saves nothing on click", async () => {
    const { save } = await show({ encryptionReady: false });

    const button = page.getByRole("button", { name: "Key hinterlegen" });
    await expect.element(button).toHaveAttribute("aria-disabled", "true");
    await expect.element(page.getByLabelText("Claude-API-Key")).toBeDisabled();

    await button.click({ force: true });
    expect(save).not.toHaveBeenCalled();
  });

  it("still lets the user see and delete a key that was stored before", async () => {
    await show({ hint: "wxyz", encryptionReady: false });

    await expect.element(page.getByText("wxyz", { exact: false })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Key löschen" })).toBeEnabled();
  });
});

describe("ApiKeyForm with an encryption secret", () => {
  it("shows no notice and keeps the button usable", async () => {
    await show();

    await expect.element(page.getByText(NOT_SET_UP, { exact: false })).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Key hinterlegen" })).toBeEnabled();
    await expect.element(page.getByLabelText("Claude-API-Key")).toBeEnabled();
  });
});

describe("ApiKeyForm showing the stored key", () => {
  it("shows the end of the stored key as the placeholder of the field", async () => {
    await show({ hint: "XXAA" });

    const field = page.getByLabelText("Claude-API-Key ersetzen");
    await expect.element(field).toHaveAttribute("placeholder", "••••XXAA");
    await expect.element(field).toHaveAccessibleDescription(/XXAA/);
    await expect
      .element(page.getByText("Gespeichert: Key", { exact: false }))
      .not.toBeInTheDocument();
  });

  it("shows no placeholder and says so when no key is stored", async () => {
    await show();

    await expect.element(page.getByText("Kein Key gespeichert.")).toBeVisible();
    await expect.element(page.getByLabelText("Claude-API-Key")).not.toHaveAttribute("placeholder");
  });
});

describe("ApiKeyForm input", () => {
  it("shows what the user types in plain text", async () => {
    await show();

    const input = page.getByLabelText("Claude-API-Key");
    await expect.element(input).toHaveAttribute("type", "text");
    await input.fill("sk-ant-abc");
    await expect.element(input).toHaveValue("sk-ant-abc");
  });
});

import "@/app/globals.css";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Outcome } from "./chat-outcome";

describe("Outcome without an access", () => {
  it("links to the profile, where a key can be saved and an access activated", async () => {
    await render(
      <Outcome question="Frage" result={{ status: "no-access" }} deletedSourceIds={new Set()} />,
    );

    await expect.element(page.getByText(/keinen KI-Zugang/)).toBeInTheDocument();
    await expect
      .element(page.getByRole("link", { name: /Profil/ }))
      .toHaveAttribute("href", "/profile");
  });
});

import "@/app/globals.css";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { NotebookWorkspace } from "./notebook-workspace";

const HINT = "Demo-Notebook: Alle Admins bearbeiten es, User können es kopieren.";

function workspace(demoKind?: "shared" | "copy") {
  return (
    <NotebookWorkspace
      name="Demo"
      sourceCount={1}
      demoKind={demoKind}
      sourcesEdit={<div>Bearbeiten</div>}
      sourcesView={<div>Ansehen</div>}
      chat={<div>Verlauf</div>}
      viewer={<div>PDF</div>}
    />
  );
}

describe("NotebookWorkspace", () => {
  it("tells admins in the header that the shared demo is shared and can be copied", async () => {
    const screen = await render(workspace("shared"));

    await expect.element(screen.getByRole("note")).toHaveTextContent(HINT);
  });

  it.each([undefined, "copy" as const])(
    "has no hint for a notebook of the kind %s",
    async (kind) => {
      const screen = await render(workspace(kind));

      await expect.element(screen.getByText(HINT)).not.toBeInTheDocument();
    },
  );
});

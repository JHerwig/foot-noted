import type { CurrentUser } from "@/features/auth";
import { DemoCard, demoCardState, sharedDemoExists, type Notebook } from "@/features/notebooks";
import { getSharedDemoGateway } from "../../_lib/notebooks";
import { copySharedDemoAction, createSharedDemoAction } from "./actions";

// The card that offers the demo notebook to this user, or nothing. Without an answer about the
// shared demo there is no card: offering a demo that may exist already could create a second one.
export async function demoCardFor(user: Pick<CurrentUser, "role">, notebooks: Notebook[]) {
  const demo = await sharedDemoExists({ demo: await getSharedDemoGateway() });
  if (demo.status !== "ok") return undefined;

  const state = demoCardState({
    isAdmin: user.role === "admin",
    sharedDemoExists: demo.exists,
    ownsCopy: notebooks.some((notebook) => notebook.demoKind === "copy"),
  });
  if (state === "create") {
    return (
      <DemoCard
        label="Demo Notebook für alle anlegen"
        pendingLabel="Wird angelegt …"
        action={createSharedDemoAction}
      />
    );
  }
  if (state === "copy") {
    return (
      <DemoCard
        label="Demo Notebook kopieren"
        pendingLabel="Wird kopiert …"
        action={copySharedDemoAction}
      />
    );
  }
  return undefined;
}

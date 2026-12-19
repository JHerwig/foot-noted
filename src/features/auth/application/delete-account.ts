import type { UserGateway } from "./authenticate";
import type { ProfileGateway } from "./profile";
import type { SessionGateway } from "./session";

// Implemented by the infrastructure layer with elevated rights, because a user cannot delete
// their own auth record. Dependent data goes with it through `on delete cascade`.
export type AccountRemovalGateway = {
  deleteAccount(userId: string): Promise<"deleted" | "unavailable">;
};

export type DeleteAccountResult =
  { status: "deleted" } | { status: "not-allowed" } | { status: "unavailable" };

// Only the signed-in user's own account can be deleted, never one named by the client.
export async function deleteAccount(deps: {
  users: UserGateway;
  profile: ProfileGateway;
  accounts: AccountRemovalGateway;
  session: SessionGateway;
}): Promise<DeleteAccountResult> {
  const user = await deps.users.getCurrentUser();
  const details = await deps.profile.getDetails();
  if (!user || !details) return { status: "unavailable" };
  if (user.role === "admin" || details.isProtected) return { status: "not-allowed" };

  if ((await deps.accounts.deleteAccount(user.id)) === "unavailable") {
    return { status: "unavailable" };
  }
  await deps.session.signOut();
  return { status: "deleted" };
}

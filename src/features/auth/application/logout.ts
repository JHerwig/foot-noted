import type { SessionGateway } from "./session";

export async function logout(deps: { gateway: SessionGateway }): Promise<void> {
  await deps.gateway.signOut();
}

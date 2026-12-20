export type CreateSharedDemoOutcome =
  | { status: "created"; notebookId: string }
  // There is a shared demo already, the unique index allows only one.
  | { status: "exists" }
  // Only admins create the shared demo.
  | { status: "forbidden" };

// Implemented by the infrastructure layer, faked in tests. It acts as the signed-in user. Throws
// when the storage is not reachable.
export type SharedDemoGateway = {
  exists(): Promise<boolean>;
  create(): Promise<CreateSharedDemoOutcome>;
};

export type SharedDemoExistsResult = { status: "ok"; exists: boolean } | { status: "unavailable" };

export type CreateSharedDemoResult = CreateSharedDemoOutcome | { status: "unavailable" };

export async function sharedDemoExists(deps: {
  demo: SharedDemoGateway;
}): Promise<SharedDemoExistsResult> {
  try {
    return { status: "ok", exists: await deps.demo.exists() };
  } catch {
    return { status: "unavailable" };
  }
}

export async function createSharedDemo(deps: {
  demo: SharedDemoGateway;
}): Promise<CreateSharedDemoResult> {
  try {
    return await deps.demo.create();
  } catch {
    return { status: "unavailable" };
  }
}

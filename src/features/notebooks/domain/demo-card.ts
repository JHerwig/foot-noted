export type DemoCardState = "create" | "copy" | "none";

// Which card the notebook list offers. Admins create the shared demo while there is none. Users
// copy it while there is one and they have no copy yet.
export function demoCardState(input: {
  isAdmin: boolean;
  sharedDemoExists: boolean;
  ownsCopy: boolean;
}): DemoCardState {
  if (input.isAdmin) return input.sharedDemoExists ? "none" : "create";
  return input.sharedDemoExists && !input.ownsCopy ? "copy" : "none";
}

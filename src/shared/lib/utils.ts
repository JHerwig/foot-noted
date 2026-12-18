// shadcn/ui resolves its helpers through `aliases.utils` in components.json, so generated components
// (`shadcn add`) import `cn` from this path. All code imports it from here, which keeps the `cn`
// package behind a single module that can be swapped.
export { cn } from "cn";

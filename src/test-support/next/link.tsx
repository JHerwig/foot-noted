import type { AnchorHTMLAttributes } from "react";

// Stands in for next/link in component tests, which run without Next.js.
export default function Link(props: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <a {...props} />;
}

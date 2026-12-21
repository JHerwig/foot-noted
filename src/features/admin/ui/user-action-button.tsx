"use client";

import { useId, type ReactNode } from "react";
import { Button } from "@/shared/ui/button";
import { Tooltip } from "@/shared/ui/tooltip";

type UserActionButtonProps = {
  // Bound on the server to the user, the client names nothing itself.
  action: () => Promise<void>;
  // Names the button for screen readers and includes the user, e.g. "anna schützen".
  label: string;
  // Says what the action does. Shown as a tooltip and read as the description of the button.
  description: string;
  children: ReactNode;
};

// An icon button of a user card. The icon alone does not say what it does.
export function UserActionButton({
  action,
  label,
  description,
  children,
}: Readonly<UserActionButtonProps>) {
  const descriptionId = useId();

  return (
    <form action={action}>
      <Tooltip content={description} contentId={descriptionId}>
        <Button
          type="submit"
          variant="outline"
          size="icon"
          className="min-h-11 min-w-11"
          aria-label={label}
          aria-describedby={descriptionId}
        >
          {children}
        </Button>
      </Tooltip>
    </form>
  );
}

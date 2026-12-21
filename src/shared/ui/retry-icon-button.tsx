import { RotateCw } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Tooltip } from "@/shared/ui/tooltip";

export const RETRY_LABEL = "Erneut versuchen";

// An icon button, the label is its tooltip and its accessible name.
export function RetryIconButton({
  onClick,
  disabled,
  label = RETRY_LABEL,
  className,
}: Readonly<{ onClick: () => void; disabled: boolean; label?: string; className?: string }>) {
  return (
    <Tooltip content={label}>
      <Button
        type="button"
        variant="outline"
        size="icon"
        // The pseudo-element reaches 8 px beyond each edge, so that the 1 px border and the pixel
        // snapping on dense screens still leave 44 px to tap (docs/ui-guidelines.md). The card keeps
        // more than 8 px between this button and the badge, so that the two never overlap.
        className={cn(
          "relative -my-2 size-9 rounded-full after:absolute after:-inset-2 after:content-['']",
          className,
        )}
        aria-label={label}
        disabled={disabled}
        onClick={onClick}
      >
        <RotateCw aria-hidden />
      </Button>
    </Tooltip>
  );
}

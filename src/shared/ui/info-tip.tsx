import { Info } from "lucide-react";
import { TipButton } from "@/shared/ui/tip-button";

type InfoTipProps = {
  // Accessible name of the icon button.
  label: string;
  content: string;
};

// A 44 px icon button that explains something on hover, focus, click and tap. The parent
// positions it, e.g. inside an input field.
export function InfoTip({ label, content }: Readonly<InfoTipProps>) {
  return (
    <TipButton
      content={content}
      aria-label={label}
      className="text-muted-foreground hover:text-foreground focus-visible:ring-ring flex size-11 shrink-0 items-center justify-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-inset"
    >
      <Info aria-hidden className="size-4" />
    </TipButton>
  );
}

import { TipButton } from "@/shared/ui/tip-button";

type SourceDateProps = { text: string; explanation: string };

// A button, so the explanation can be reached by keyboard and by tap, not only by hover. The
// text row stays compact, the pseudo-element grows the touch target to 44 px
// (docs/ui-guidelines.md).
export function SourceDate({ text, explanation }: Readonly<SourceDateProps>) {
  return (
    <TipButton
      content={explanation}
      className="text-muted-foreground focus-visible:ring-ring relative cursor-help rounded px-1 text-xs after:absolute after:-inset-y-3.5 after:inset-x-0 after:content-[''] underline decoration-dotted underline-offset-2 focus-visible:ring-2 focus-visible:outline-none"
    >
      {text}
    </TipButton>
  );
}

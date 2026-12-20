import { TipButton } from "@/shared/ui/tip-button";

type SourceDateProps = { text: string; explanation: string };

// A button, so the explanation can be reached by keyboard and by tap, not only by hover. The
// target is 44 px high (docs/ui-guidelines.md).
export function SourceDate({ text, explanation }: Readonly<SourceDateProps>) {
  return (
    <TipButton
      content={explanation}
      className="text-muted-foreground focus-visible:ring-ring min-h-11 cursor-help rounded px-1 text-xs underline decoration-dotted underline-offset-2 focus-visible:ring-2 focus-visible:outline-none"
    >
      {text}
    </TipButton>
  );
}

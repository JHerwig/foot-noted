import { cn } from "@/shared/lib/utils";

const LOGO_NAME = "foot-noted";

// Intrinsic sizes equal the SVG viewBox, so the browser reserves the space before the image loads.
const VARIANTS = {
  inline: { file: "einzeilig", width: 801, height: 150, className: "h-7 w-auto" },
  square: { file: "quadratisch", width: 353, height: 353, className: "size-24" },
} as const;

type LogoVariant = keyof typeof VARIANTS;

type LogoProps = {
  variant: LogoVariant;
  className?: string;
};

const logoPath = (file: string, theme: "light" | "dark") =>
  `/logos/foot-noted-${file}-${theme}.svg`;

// The theme is picked in CSS (`.dark` class), not in JS, so the wrong variant never flashes on load.
// Only the light image carries the name, so a screen reader announces it once.
// A plain <img>: next/image does not optimise SVGs, and it cannot be loaded in the component tests.
/* eslint-disable @next/next/no-img-element */
export function Logo({ variant, className }: Readonly<LogoProps>) {
  const { file, width, height, className: sizeClass } = VARIANTS[variant];
  const imageClass = cn(sizeClass, className);

  return (
    <>
      <img
        src={logoPath(file, "light")}
        alt={LOGO_NAME}
        width={width}
        height={height}
        className={cn(imageClass, "dark:hidden")}
      />
      <img
        src={logoPath(file, "dark")}
        alt=""
        aria-hidden
        width={width}
        height={height}
        className={cn(imageClass, "hidden dark:block")}
      />
    </>
  );
}

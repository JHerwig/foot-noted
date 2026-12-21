"use client";

import { Moon, Sun } from "lucide-react";
import { Switch } from "@/shared/ui/switch";
import { useTheme } from "./use-theme";

export function HeaderThemeSwitch() {
  const { theme, setTheme } = useTheme();

  return (
    <div className="text-muted-foreground flex min-h-11 items-center gap-2">
      <Sun aria-hidden className="size-4" />
      <Switch
        aria-label="Zwischen hellem und dunklem Design wechseln"
        checked={theme === "dark"}
        onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")}
      />
      <Moon aria-hidden className="size-4" />
    </div>
  );
}

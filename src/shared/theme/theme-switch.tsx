"use client";

import { Switch } from "@/shared/ui/switch";
import { useTheme } from "./use-theme";

export function ThemeSwitch() {
  const { theme, setTheme } = useTheme();

  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
      <span>Dunkles Design</span>
      <Switch
        checked={theme === "dark"}
        onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")}
      />
    </label>
  );
}

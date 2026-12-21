import { DisabledButton } from "@/shared/ui/disabled-button";

const PREVIEW_HINT = "Vorschau: Mehrere KI-Provider sind noch nicht verfügbar.";

// Placeholder for the planned extension (F10): no input, no route, no request.
export function ProvidersPreview() {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">Geplant ist eine Erweiterung der Zugänge:</p>
      <ul className="list-disc pl-5 text-sm text-muted-foreground">
        <li>beliebig viele weitere KI-Provider einrichten</li>
        <li>pro Provider ein einstellbares Token-Kontingent</li>
        <li>bei erreichtem Kontingent zum nächsten Provider in der Reihenfolge wechseln</li>
      </ul>
      <DisabledButton reason={PREVIEW_HINT}>+ KI-Provider hinzufügen</DisabledButton>
    </div>
  );
}

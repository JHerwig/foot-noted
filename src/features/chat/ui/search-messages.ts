import type { SearchNotebookResult, SourceSearchResult } from "../application/search-notebook";

export function describeSourceResult(result: SourceSearchResult): string {
  switch (result.status) {
    case "found": {
      const pages = [...new Set(result.hits.map((hit) => hit.pageNumber))].sort((a, b) => a - b);
      const label = pages.length === 1 ? "Seite" : "Seiten";
      return `${result.hits.length} ${result.hits.length === 1 ? "Stelle" : "Stellen"} gefunden (${label} ${pages.join(", ")})`;
    }
    case "no-match":
      return "Keine passende Stelle";
    case "not-ready":
      return result.reason === "processing"
        ? "Noch in Verarbeitung, nicht durchsucht"
        : "Verarbeitung fehlgeschlagen, nicht durchsucht";
    case "failed":
      return "Die Suche in dieser Quelle ist fehlgeschlagen";
  }
}

type Refusal = Exclude<SearchNotebookResult["status"], "ok">;

const REFUSALS: Record<Refusal, string> = {
  "invalid-question":
    "Bitte formuliere eine Frage mit mindestens einem Wort (höchstens 1000 Zeichen).",
  "no-sources": "Lade zuerst ein PDF hoch, dann kannst du Fragen dazu stellen.",
  "not-configured":
    "In dieser Installation ist noch keine KI eingerichtet, deshalb kann ich keine Fragen beantworten.",
  unavailable:
    "Die Quellen konnten gerade nicht gelesen werden. Bitte versuche es in einem Moment erneut.",
};

export function refusalMessage(status: Refusal): string {
  return REFUSALS[status];
}

export const NOT_REWRITTEN_NOTICE =
  "Die Suchbegriffe konnten gerade nicht erweitert werden. Gesucht wurde mit den Wörtern deiner Frage, Synonyme fehlen deshalb.";

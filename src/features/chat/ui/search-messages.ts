import type { NoAnswerReason, ProviderFailure } from "../application/answer-question";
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
      return "Noch in Verarbeitung, nicht durchsucht";
    case "failed":
      return "Die Suche in dieser Quelle ist fehlgeschlagen";
  }
}

type Refusal = Exclude<SearchNotebookResult["status"], "ok"> | "no-access";

const REFUSALS: Record<Refusal, string> = {
  "invalid-question":
    "Bitte formuliere eine Frage mit mindestens einem Wort (höchstens 1000 Zeichen).",
  "no-sources": "Lade zuerst ein PDF hoch, dann kannst du Fragen dazu stellen.",
  "no-access":
    "Du hast noch keinen KI-Zugang. Hinterlege in deinem Profil einen eigenen Claude-API-Key oder bitte den Admin um Freigabe.",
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

export const NO_ANSWER_MESSAGE =
  "Keine passende Stelle gefunden. Formuliere die Frage anders oder lade weitere Quellen hoch.";

export const UNCONFIRMED_ANSWER_MESSAGE =
  "In den gefundenen Stellen steht keine belegbare Antwort auf deine Frage. Formuliere die Frage anders oder lade weitere Quellen hoch.";

export function noAnswerMessage(reason: NoAnswerReason): string {
  return reason === "no-passage" ? NO_ANSWER_MESSAGE : UNCONFIRMED_ANSWER_MESSAGE;
}

const PROVIDER_MESSAGES: Record<ProviderFailure, string> = {
  "rate-limited":
    "Die KI ist gerade ausgelastet. Bitte versuche es in ein paar Minuten noch einmal.",
  timeout: "Die KI hat zu lange gebraucht. Bitte versuche es noch einmal.",
  unavailable: "Die KI ist gerade nicht erreichbar. Bitte versuche es in einem Moment erneut.",
  "invalid-output":
    "Die KI hat keine verwertbare Antwort geliefert. Bitte versuche es noch einmal oder formuliere die Frage anders.",
  "no-credit":
    "Das Guthaben deines KI-Zugangs ist aufgebraucht. Lade Guthaben auf oder nutze einen anderen Zugang.",
  "pool-empty":
    "Das gemeinsame Token-Kontingent ist aufgebraucht. Es wird nach Ablauf des Zeitfensters wieder frei, oder du hinterlegst einen eigenen Key im Profil.",
  "invalid-key":
    "Der Anbieter hat deinen API-Key abgelehnt. Prüfe ihn in deinem Profil oder hinterlege einen neuen.",
};

export function providerErrorMessage(reason: ProviderFailure): string {
  return PROVIDER_MESSAGES[reason];
}

export const CONTRADICTION_WARNING =
  "Achtung: Die Quellen widersprechen sich. Keine Antwort ist als richtig markiert. Prüfe die Belege selbst.";

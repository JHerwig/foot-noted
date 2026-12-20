import type { RetrySourceResult } from "../application/retry-source";

// A source that is no longer failed needs no message: the list shows its current state.
export function retryMessage(result: RetrySourceResult): string | null {
  switch (result.status) {
    case "restarted":
    case "not-failed":
      return null;
    case "not-found":
      return "Diese Quelle gibt es nicht mehr. Lade die Seite neu.";
    case "unavailable":
      return "Der neue Versuch hat gerade nicht geklappt. Bitte versuche es in einem Moment erneut.";
  }
}

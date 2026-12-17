const SECONDS_PER_MINUTE = 60;

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export function rateLimitMessage(retryAfterSeconds: number): string {
  const wait =
    retryAfterSeconds < SECONDS_PER_MINUTE
      ? plural(retryAfterSeconds, "Sekunde", "Sekunden")
      : plural(Math.ceil(retryAfterSeconds / SECONDS_PER_MINUTE), "Minute", "Minuten");
  return `Zu viele Versuche. Bitte warte ${wait}.`;
}

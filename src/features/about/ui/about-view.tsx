import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";
import { LoadError } from "@/shared/ui/load-error";
import type { AboutData } from "../domain/about-data";

const UNKNOWN = "unbekannt";

function formatBuildDate(isoDate: string): string {
  return new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(isoDate),
  );
}

// `data` is null when the generated file could not be read.
export function AboutView({ data }: Readonly<{ data: AboutData | null }>) {
  if (!data) return <LoadError>Die Angaben zur App konnten nicht geladen werden.</LoadError>;

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Version</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm">
            <span className="font-mono">{data.commit ?? UNKNOWN}</span>
            {" · "}
            <time dateTime={data.builtOn}>{formatBuildDate(data.builtOn)}</time>
          </p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Verwendete Bibliotheken</CardTitle>
        </CardHeader>
        <CardContent>
          {data.libraries.length === 0 ? (
            <p className="text-muted-foreground text-sm">Keine Bibliotheken gefunden.</p>
          ) : (
            <ul className="divide-line flex flex-col divide-y text-sm">
              {data.libraries.map((library) => (
                <li
                  key={library.name}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 py-2"
                >
                  <span className="font-medium break-all">{library.name}</span>
                  <span className="text-muted-foreground">
                    {library.version} · {library.license ?? UNKNOWN}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

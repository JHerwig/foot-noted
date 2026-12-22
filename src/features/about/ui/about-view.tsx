import { ExternalLink } from "lucide-react";
import { REPOSITORY_URL } from "@/shared/config/repository";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";
import { GithubIcon } from "@/shared/ui/github-icon";
import { LoadError } from "@/shared/ui/load-error";
import type { AboutData } from "../domain/about-data";

const UNKNOWN = "unbekannt";

function formatBuildDate(isoDate: string): string {
  return new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(isoDate),
  );
}

// On narrow screens only the repository path stays visible. The label keeps the full URL in the
// accessible name, which also contains the visible text (WCAG 2.5.3).
function SourceLink() {
  const { origin, pathname } = new URL(REPOSITORY_URL);
  const [owner, repository] = pathname.split("/").filter(Boolean);

  return (
    <a
      href={REPOSITORY_URL}
      aria-label={`${REPOSITORY_URL} (öffnet in neuem Tab)`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 break-all underline-offset-4 hover:underline"
    >
      <GithubIcon className="size-4 shrink-0" />
      <span>
        <span className="max-sm:hidden">{`${origin}/${owner}`}</span>
        {`/${repository}/`}
      </span>
      <ExternalLink aria-hidden="true" className="size-4 shrink-0" />
    </a>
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
          <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-6 gap-y-2 text-sm">
            <dt className="text-muted-foreground">Version</dt>
            <dd>
              <span className="font-mono">{data.commit ?? UNKNOWN}</span>
              {" · "}
              <time dateTime={data.builtOn}>{formatBuildDate(data.builtOn)}</time>
            </dd>
            <dt className="text-muted-foreground">Quellcode</dt>
            <dd>
              <SourceLink />
            </dd>
          </dl>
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

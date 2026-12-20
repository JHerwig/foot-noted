import type { SourceSummary } from "../application/list-sources";

export type SourceGroups = { ready: SourceSummary[]; failed: SourceSummary[] };

// "Incomplete" is a ready source, so it belongs to the ready group, as does everything still running.
export function groupSources(sources: SourceSummary[]): SourceGroups {
  return {
    ready: sources.filter((source) => source.status !== "failed"),
    failed: sources.filter((source) => source.status === "failed"),
  };
}

export function viewableSources(sources: SourceSummary[]): SourceSummary[] {
  return groupSources(sources).ready;
}

import type { SourceSearchResult } from "../application/search-notebook";

// Filled by the contradiction detection of #87. The section is prepared here and stays hidden
// as long as nothing is passed in.
export type Contradiction = { id: string; statement: string; sourceNames: string[] };

type NotSearched = Extract<SourceSearchResult, { status: "not-ready" | "failed" }>;

export type SearchGroups = {
  hits: Extract<SourceSearchResult, { status: "found" }>[];
  contradictions: Contradiction[];
  errors: NotSearched[];
};

// Sources without a matching passage are left out on purpose: they are neither a result nor a
// problem, and with many sources they would only bury the ones that matter.
export function groupSearchResults(
  sources: SourceSearchResult[],
  contradictions: Contradiction[] = [],
): SearchGroups {
  const groups: SearchGroups = { hits: [], contradictions, errors: [] };
  for (const source of sources) {
    if (source.status === "found") groups.hits.push(source);
    else if (source.status !== "no-match") groups.errors.push(source);
  }
  return groups;
}

export function hasSearchGroups(groups: SearchGroups): boolean {
  return groups.hits.length + groups.contradictions.length + groups.errors.length > 0;
}

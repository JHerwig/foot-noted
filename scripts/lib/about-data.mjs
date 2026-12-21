// Builds the data of the "Über foot-noted" page. Pure, so that it can be tested without a repository.

const SHORT_COMMIT_LENGTH = 7;
const ISO_DATE_LENGTH = 10;

// `readInstalled` returns `{ version, license }` of the installed package or null when it is missing.
export function buildAboutData({ dependencies, readInstalled, commit, builtAt }) {
  const libraries = Object.keys(dependencies)
    .sort((a, b) => a.localeCompare(b))
    .map((name) => {
      const installed = readInstalled(name);
      return {
        name,
        version: installed?.version ?? dependencies[name],
        license: installed?.license ?? null,
      };
    });

  return {
    commit: commit ? commit.slice(0, SHORT_COMMIT_LENGTH) : null,
    builtOn: builtAt.toISOString().slice(0, ISO_DATE_LENGTH),
    libraries,
  };
}

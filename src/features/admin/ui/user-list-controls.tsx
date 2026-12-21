import { Input } from "@/shared/ui/input";
import { SortButtons } from "./sort-buttons";
import {
  toggleSort,
  TRI_STATES,
  USER_SORT_KEYS,
  type TriState,
  type UserListQuery,
  type UserSortKey,
} from "./user-list-query";

const SORT_LABELS: Record<UserSortKey, string> = {
  username: "Nickname",
  notebooks: "Notebooks",
  storage: "Speicher",
  lastLogin: "Letzter Login",
};

const SORT_OPTIONS = USER_SORT_KEYS.map((key) => ({ key, label: SORT_LABELS[key] }));

const TRI_STATE_LABELS: Record<TriState, string> = { all: "Alle", yes: "Ja", no: "Nein" };

type UserListControlsProps = {
  query: UserListQuery;
  onChange: (patch: Partial<UserListQuery>) => void;
};

function TriStateFilter({
  label,
  value,
  onChange,
}: Readonly<{ label: string; value: TriState; onChange: (value: TriState) => void }>) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <select
        value={value}
        onChange={(event) => {
          const next = TRI_STATES.find((state) => state === event.target.value);
          if (next) onChange(next);
        }}
        className="border-input bg-card min-h-11 rounded-lg border px-2"
      >
        {Object.entries(TRI_STATE_LABELS).map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

export function UserListControls({ query, onChange }: Readonly<UserListControlsProps>) {
  return (
    <div className="flex flex-col gap-3">
      <div role="search" aria-label="User filtern" className="flex flex-wrap items-center gap-3">
        <label className="flex min-w-48 flex-1 items-center gap-2 text-sm">
          <span className="text-muted-foreground">Nickname</span>
          <Input
            type="search"
            className="h-11"
            value={query.q}
            onChange={(event) => onChange({ q: event.target.value })}
          />
        </label>
        <TriStateFilter
          label="Freigegeben"
          value={query.approved}
          onChange={(approved) => onChange({ approved })}
        />
        <TriStateFilter
          label="Geschützt"
          value={query.protected}
          onChange={(value) => onChange({ protected: value })}
        />
      </div>
      <SortButtons
        label="User sortieren"
        options={SORT_OPTIONS}
        sort={query.sort}
        dir={query.dir}
        onSort={(key) => {
          const next = toggleSort({ key: query.sort, dir: query.dir }, key);
          onChange({ sort: next.key, dir: next.dir });
        }}
      />
    </div>
  );
}

import { describe, expect, it } from "vitest";
import type { NotebookOverview } from "../application/manage-notebooks";
import { sortNotebooks } from "./notebook-sort";

function notebook(number: number, overrides: Partial<NotebookOverview> = {}): NotebookOverview {
  return {
    id: `n${number}`,
    number,
    sourceCount: 0,
    storageBytes: 0,
    lastQuestionAt: null,
    ...overrides,
  };
}

const numbers = (list: NotebookOverview[]) => list.map((entry) => entry.number);

const notebooks = [
  notebook(1, { sourceCount: 2, storageBytes: 500, lastQuestionAt: new Date("2026-01-01") }),
  notebook(2, { sourceCount: 5, storageBytes: 100 }),
  notebook(3, { sourceCount: 2, storageBytes: 900, lastQuestionAt: new Date("2026-02-01") }),
];

describe("sortNotebooks", () => {
  it("puts the newest question first and notebooks without a question last", () => {
    expect(numbers(sortNotebooks(notebooks, "lastQuestion", "desc"))).toEqual([3, 1, 2]);
  });

  it("keeps notebooks without a question last when sorting ascending", () => {
    expect(numbers(sortNotebooks(notebooks, "lastQuestion", "asc"))).toEqual([1, 3, 2]);
  });

  it("sorts by sources and breaks ties by number", () => {
    expect(numbers(sortNotebooks(notebooks, "sources", "desc"))).toEqual([2, 1, 3]);
    expect(numbers(sortNotebooks(notebooks, "sources", "asc"))).toEqual([1, 3, 2]);
  });

  it("sorts by storage", () => {
    expect(numbers(sortNotebooks(notebooks, "storage", "desc"))).toEqual([3, 1, 2]);
    expect(numbers(sortNotebooks(notebooks, "storage", "asc"))).toEqual([2, 1, 3]);
  });

  it("does not change the given list", () => {
    const copy = [...notebooks];

    sortNotebooks(notebooks, "storage", "asc");

    expect(notebooks).toEqual(copy);
  });
});

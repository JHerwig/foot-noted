# ADR 0002: Generated answers with citations and visible contradictions

- **Status:** Accepted
- **Date:** 2026-12-16

## Context

Users ask questions about the PDFs in a notebook. The task description asks for "an answer with citations" and for jumping from a citation to the passage in the source. Generated text can contain claims that no source supports, and it tends to merge contradicting sources into one statement.

## Alternatives considered

- **List of hits without a generated answer.** Every displayed statement would be verbatim source text, but it does not clearly satisfy the task's requirement of an answer.
- **One generated answer with inline citations**, as in NotebookLM. Closest to the original, but contradictions are easy to miss when they are blended into a single text.
- **One generated answer above a flat list of hits.** Satisfies the task, but the answer has to pick or blend statements when sources disagree.

## Decision

A question produces a generated answer. Below it, all sources that support the answer are listed, each with the quoted passage.

If sources contradict each other, the contradicting answer follows below with a warning, again with all of its sources and quoted passages. No answer is marked as correct, including the one backed by the majority.

- Only quotes that were validated server-side against the source are shown. An answer without a validated quote is not shown.
- Results appear once complete and validated. They are not streamed.
- Follow-up questions use the history as context, and the interpreted question is displayed.

## Consequences

- The requirement of an answer with citations is met.
- Contradictions stay visible instead of being blended into one answer.
- The model output must be structured: a list of answers, each with its own citations.
- Validation proves that a quote exists in the source. It does not prove that the answer is a correct reading of the quote, so users have to be able to check the passage with one click.

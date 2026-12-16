# ADR 0001: PDF processing and citation highlighting

- **Status:** Accepted
- **Date:** 2026-12-16

## Context

Users upload PDFs, ask questions about them and jump from a citation to the cited passage, which is visually highlighted.

Digital PDFs contain a text layer, including the position of the text on the page. Scanned PDFs contain only images. Vision models can usually transcribe a scan well, but return no or unreliable positions for the recognized text.

## Decision

Text extraction is decided per page:

- **Pages with a text layer** are extracted directly. A citation jumps to the passage and highlights the exact text.
- **Pages without a text layer** are transcribed by the configured AI provider, if it supports image or PDF input. A citation jumps to the page, marks the page and shows the cited text next to it.

If no provider with that capability is configured:

- A fully scanned PDF is rejected with a message stating that text recognition is not enabled in this installation.
- A mixed PDF is accepted with its readable pages. The user is shown which pages are missing.

## Alternatives considered

- **Reject all scanned PDFs.** Least effort, but scans are supposed to work.
- **OCR with coordinates** (e.g. Tesseract, Azure Document Intelligence). Enables exact highlighting on scans, but adds another dependency or service and considerable complexity.
- **Provider-dependent highlighting** (exact if the provider returns coordinates, page-level otherwise). Best possible result per provider, but two code paths to build and test.

## Consequences

- Scan support works with any vision-capable model and needs no dedicated OCR service.
- Highlighting precision differs between digital and scanned pages. No highlight is ever drawn at a guessed position.
- The provider abstraction must expose whether image/PDF input is supported.
- Extracted text must keep its page number and origin (text layer or transcription); text-layer content must also keep its position.
- Transcribing scans causes provider costs and longer processing times, and transcription errors can end up in citations.

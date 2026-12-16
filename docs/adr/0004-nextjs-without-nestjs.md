# ADR 0004: Next.js als einziges Anwendungsframework, kein NestJS

- **Status:** Accepted
- **Datum:** 2026-12-17

## Kontext

foot-noted braucht eine React-UI und eine Serverseite für Autorisierung, Uploads, PDF-Verarbeitung und LLM-Aufrufe. Es wird von einer Person gebaut und hat einen Client: das eigene Web-Frontend.

## Alternativen

- **Next.js-Frontend mit separatem NestJS-Backend.** Starke Konventionen für Module und Dependency Injection, und eine API, die weitere Clients bedienen könnte. Es bedeutet zwei Anwendungen zu bauen, zu deployen und zu testen, plus CORS, Session-Handling über beide und geteilte Typen dazwischen. Es gibt keinen zweiten Client, der das rechtfertigen würde.
- **React SPA (Vite) mit NestJS-Backend.** Klare Trennung zwischen Client und Server, mit demselben Overhead von zwei Anwendungen und ohne Server Rendering.
- **Nur Next.js** (App Router, Route Handlers und serverseitiger Code).

## Entscheidung

Die Anwendung ist eine einzelne Next.js-App in TypeScript. Es gibt kein NestJS-Backend.

Next.js wird als Delivery-Mechanismus behandelt. Route Handlers und Server Actions validieren den Input, rufen einen Use Case auf und bilden das Ergebnis ab. Use Cases und Domänencode importieren nichts aus Next.js, und externe Dienste werden hinter eigenen Interfaces injiziert.

## Konsequenzen

- Ein Repository, ein Build, ein Deployment und ein Satz Typen von der Datenbank bis zur UI.
- Die Schichtung, die NestJS über Module und DI nahelegen würde, liefert das Framework nicht. Sie muss per Konvention eingehalten und sollte mit Lint-Regeln auf Imports erzwungen werden.
- Lang laufende Arbeit wie PDF-Verarbeitung passt nicht in einen gewöhnlichen Request und braucht ein eigenes Ausführungsmodell. Das ist eine eigene Entscheidung.
- Wird später ein zweiter Client oder eine eigenständige API gebraucht, können Use Cases und Domänencode hinter einen anderen Delivery-Mechanismus wie NestJS umziehen.

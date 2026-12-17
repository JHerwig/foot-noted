import type { PdfDocument } from "./pdf-writer";

export const DEMO_NOTEBOOK_NAME = "Demo: Mietvertrag";

// All texts are written for the demo. The third document amends the first two on purpose, so that
// the sources contradict each other and the app shows how it handles that.
export type DemoDocument = { fileName: string; document: PdfDocument };

export const RENT_CONTRACT_FILE = "Mietvertrag.pdf";
export const TENANT_NOTICE_FILE = "Mieterinformation.pdf";
export const AMENDMENT_FILE = "Nachtrag.pdf";

export const RENT_CONTRACT_NOTICE_QUOTE =
  "Die Kündigungsfrist beträgt für beide Vertragsparteien drei Monate zum Monatsende.";
export const TENANT_NOTICE_QUOTE =
  "Mieter und Vermieter kündigen mit einer Frist von drei Monaten zum Monatsende.";
export const AMENDMENT_QUOTE =
  "Die Kündigungsfrist beträgt abweichend davon sechs Monate zum Quartalsende.";

export const RENT_CONTRACT: DemoDocument = {
  fileName: RENT_CONTRACT_FILE,
  document: {
    createdAt: new Date(Date.UTC(2021, 2, 1)),
    pages: [
      {
        paragraphs: [
          "Mietvertrag über die Wohnung im zweiten Obergeschoss des Hauses Musterstraße 12.",
          "Vermieterin ist die Muster Hausverwaltung GmbH, Mieter ist Herr Beispiel.",
          "Die Miete beträgt 850 Euro im Monat zuzüglich 150 Euro Nebenkosten.",
        ],
      },
      {
        paragraphs: [
          "§ 7 Kündigung",
          RENT_CONTRACT_NOTICE_QUOTE,
          "Die Kündigung muss schriftlich erfolgen und spätestens am dritten Werktag eines Monats zugehen.",
        ],
      },
    ],
  },
};

export const TENANT_NOTICE: DemoDocument = {
  fileName: TENANT_NOTICE_FILE,
  document: {
    createdAt: new Date(Date.UTC(2022, 8, 15)),
    pages: [
      {
        paragraphs: [
          "Information für Mieter der Musterstraße 12",
          "Dieses Merkblatt fasst die wichtigsten Regeln des Mietvertrags zusammen.",
          TENANT_NOTICE_QUOTE,
          "Bei Fragen zur Betriebskostenabrechnung wenden Sie sich bitte an die Hausverwaltung.",
        ],
      },
    ],
  },
};

export const AMENDMENT: DemoDocument = {
  fileName: AMENDMENT_FILE,
  document: {
    createdAt: new Date(Date.UTC(2024, 5, 1)),
    pages: [
      {
        paragraphs: [
          "Nachtrag Nr. 1 zum Mietvertrag Musterstraße 12",
          "Die Parteien vereinbaren eine Änderung der Regelung zur Kündigung.",
        ],
      },
      {
        paragraphs: [
          "§ 1 Änderung von § 7 des Mietvertrags",
          AMENDMENT_QUOTE,
          "Alle übrigen Regelungen des Mietvertrags bleiben unverändert.",
        ],
      },
    ],
  },
};

export const DEMO_DOCUMENTS: DemoDocument[] = [RENT_CONTRACT, TENANT_NOTICE, AMENDMENT];

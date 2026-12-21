export type DemoConfirmation = {
  kind: "swap" | "disable";
  title: string;
  text: string;
  confirmLabel: string;
};

// What an admin has to confirm before the switch "Als Demo verwenden" takes effect. Turning it on
// while there is no demo, and anything that leaves the status as it is, needs no question.
export function demoConfirmation(input: {
  wasShared: boolean;
  shared: boolean;
  // The name of the shared demo, when it is another notebook than this one.
  otherDemoName?: string;
}): DemoConfirmation | null {
  if (input.shared && !input.wasShared && input.otherDemoName) {
    return {
      kind: "swap",
      title: "Demo tauschen?",
      text: `Das bisherige Demo „${input.otherDemoName}“ ist danach nur noch für seinen Besitzer sichtbar.`,
      confirmLabel: "Tauschen",
    };
  }
  if (!input.shared && input.wasShared) {
    return {
      kind: "disable",
      title: "Demo zurücknehmen?",
      text: "Danach steht Usern keine Demo mehr zur Verfügung. Bereits kopierte Notebooks bleiben erhalten.",
      confirmLabel: "Ausschalten",
    };
  }
  return null;
}

# Lizenzprüfung der Dependencies

foot-noted steht unter der [MIT-Lizenz](../LICENSE). Dieses Dokument hält fest, ob alle Dependencies damit vereinbar sind (Issue #300).

## Vorgehen

`pnpm licenses list --json` listet die Lizenzen aller installierten Pakete, auch der transitiven (Stand 2026-12-21, 555 Pakete inkl. Dev-Dependencies; plattformspezifische Binärpakete erscheinen nur für das Prüfsystem Windows x64).

## Ergebnis

| Lizenz | Pakete | Bewertung |
| --- | --- | --- |
| MIT | 478 | vereinbar |
| Apache-2.0 | 30 | vereinbar |
| ISC | 15 | vereinbar |
| BSD-2-Clause, BSD-3-Clause | 11, 7 | vereinbar |
| BlueOak-1.0.0 | 4 | vereinbar (permissiv) |
| 0BSD, Unlicense, CC0-1.0, MIT OR CC0-1.0 | je 1 | vereinbar |
| Python-2.0 | 1 (`argparse`) | vereinbar (permissiv, GPL-kompatibel) |
| MPL-2.0 | 3 (`axe-core`, `lightningcss`, plattformspezifisches `lightningcss`-Binary) | vereinbar, siehe unten |
| CC-BY-4.0 | 1 (`caniuse-lite`) | vereinbar, siehe unten |
| Apache-2.0 AND LGPL-3.0-or-later | 1 (`@img/sharp-win32-x64`) | vereinbar, siehe unten |

Es gibt **keine** Dependency unter GPL oder AGPL. Deshalb wurden keine Befund-Issues angelegt.

## Begründungen für schwache Copyleft- und Sonderlizenzen

- **MPL-2.0** (`axe-core`, `lightningcss`): Das Copyleft gilt dateiweise und nur für Änderungen an den MPL-Dateien selbst. Beide Pakete werden unverändert als Dependency bzw. Build-/Testwerkzeug genutzt, die eigene Lizenz bleibt unberührt.
- **LGPL-3.0-or-later** (`sharp`-Binärpaket mit der vorkompilierten `libvips`, transitiv über `next`): Die Bibliothek wird unverändert und als eigenständiges, dynamisch geladenes Binary genutzt und nicht in den eigenen Code eingebunden. Das ist bei reiner Nutzung mit einer MIT-Lizenz vereinbar. Auf Linux (Vercel) kommt das entsprechende `@img/sharp-libvips-linux-*`-Paket mit derselben Lizenz zum Einsatz.
- **CC-BY-4.0** (`caniuse-lite`): Reine Browser-Kompatibilitätsdaten für den Build. Sie verlangen lediglich Namensnennung, die über die Paketlizenz erfüllt ist.

## Wiederholen

```bash
pnpm licenses list --json
```

Ein neues Paket unter GPL/AGPL oder einer anderen nicht MIT-vereinbaren Lizenz wird als eigenes Issue angelegt.

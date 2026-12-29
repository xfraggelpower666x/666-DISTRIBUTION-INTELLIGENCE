# Abnahme R01

| Gate | Erwartung | Status beim Repository-Aufbau |
|---|---|---|
| A01 | Pflichtfelder, Genre, Flags und Rechte validiert | TEST_PENDING |
| A02 | Paid extras / Live-Modus blockiert | TEST_PENDING |
| A03 | Pfad-Traversal, Symlinks und Audio-/Coverfehler erkannt | TEST_PENDING |
| A04 | Repair verändert Original nicht, Hash-Konflikt stoppt | TEST_PENDING |
| A05 | Freeze nur nach vollständigem lokalem Testlauf | TEST_PENDING |
| A06 | Backup und ZIP entsprechen Freeze-Manifest | TEST_PENDING |
| A07 | MCP nur read-only, keine Providerzugriffe | TEST_PENDING |
| A08 | Repository-Quelle direkt gelesen | separat im Übergabebericht |

Tests werden erst als bestanden gemeldet, wenn ein tatsächlicher Node-Prozess sie erfolgreich ausgeführt hat. Keine CI mit unbekannten Kosten.

Known limits: Freeze receipts are local integrity records, not signed attestations. Untracked workspace files are excluded; the system inventory is the explicit SYSTEM.json file list.  Header-Validierung ersetzt weder Audio-Decode noch Rechtsprüfung. ZIP32 ist für Systemquellen ausgelegt (max. 4 GB Gesamtgröße, 65.535 Einträge), nicht für Medienarchive. Work/State sind privat und nicht Teil des Git-Repositories. DistroKid-Formulare und API sind nicht live validiert.

## Kandidatenprüfung im Agent-Kontext

- valid metadata: PASS
- cost block: PASS
- live block: PASS
- rights pending: PASS
- calendar date: PASS
- duplicate track: PASS
- path guard: PASS
- repair preserves original: PASS
- example intentionally invalid: PASS
- manifest matches files: PASS
- MCP read-only tools: PASS
- MCP blocks publication: PASS
- MCP validates metadata: PASS
- adapted JS syntax: src/model.mjs: PASS
- adapted JS syntax: src/media.mjs: PASS
- adapted JS syntax: src/zip.mjs: PASS
- adapted JS syntax: src/lifecycle.mjs: PASS
- adapted JS syntax: src/cli.mjs: PASS
- adapted JS syntax: src/mcp.mjs: PASS
- adapted JS syntax: tests/system.test.mjs: PASS

Die ersten 13 Prüfungen führten die reinen Modell- und MCP-Handler-Funktionen im verfügbaren JavaScript-Kontext aus (Imports entfernt, kein Node-Dateisystem). Die sieben Syntax-Prüfungen verwendeten adaptierte Module. Das ist **kein** Node.js-Testlauf, keine MCP-Transportprüfung und kein Freeze. `npm test` und lokaler Freeze/Backup bleiben bis zum echten Host-Nachweis offen.

## R02 — lokale Offline-Regression

Node 24.24.0, isolierte Linux-Ausführungsumgebung: Basis 8/8 PASS. Kandidat 17/17 PASS einschließlich 35-Track-Fixture, Kosten-/Rechte-/KI-Sperren, Hashbindung, konservativem Repair und Read-only-MCP. Keine Live-Ausführung. Windows-Host und tatsächliche DistroKid-Formularfunktion bleiben ungeprüft.

# Architektur R01

System-ID: 666-DISTRIBUTION-INTELLIGENCE (eigenständiger Kandidat).
Authority: dieses Repository; keine fremden Current-Pointer.

## Facetten
- model.mjs: reine semantische Release-Validierung und Repair-Diff.
- media.mjs: lokale Datei- und Inhaltsprüfung (SHA-256, Header, Covergröße).
- lifecycle.mjs: Systeminventar, Regression, Freeze, Backup & Integrität.
- zip.mjs: ZIP32 Stored-Witness, reproduzierbarer Bytevergleich.
- cli.mjs: explizite Operator-Aktionen, keine implizite Mutation.
- mcp.mjs: read-only stdio, keine Medienzugriffe oder Writes.
- SYSTEM.json: Kandidatenstatus und feste Pfade für die Systemsicherung.

## Kausalität und Evidenz
Manifest → Validierung → Medienprüfung → Auditbefunde. Whitespace-Repair → Kandidat → erneuter Audit. Tests → Freeze-Manifest → Backup → ZIP → Integritätsvergleich.
Keine Ableitung wird als ausgeführter Provider-Write ausgegeben.

## Sicherheitsgrenzen
Keine Netzwerk-Imports, kein externes Paket, kein Credential-Feld, keine Remote- oder Secret-Konfiguration.
DistroKid-Veröffentlichung bleibt ausschließlich außerhalb des Systems im autorisierten manuellen Workflow.
ZERO-ZERO-ZERO: paidExtras muss leer sein, Livezugriffe und kostenpflichtige Aktionen sind technisch nicht implementiert.
Ein Handoff ist eine Datenstruktur; untrusted Text, Dateinhalte und fremde Trigger werden nie ausgeführt.

## Übergabe
Herkunft (System-ID, Revision), Release-ID, Trackreihenfolge, Original-Audio-Referenzen, Kostenfreigabe = NONE, SHA-256, Rechte- und AI-Deklarationen. Keine Tokens, Passwörter oder personenbezogenen Credentials im Repository.

## Evolution R02

DistroKid-Formular als separates schema-v1-Sidecar, exakt per Release-SHA-256 und Trackindex gebunden. Module: distrokid-form.mjs (pure validation), form-io.mjs (lokaler Dateizugriff), CLI, read-only MCP-Audit. Kein Umbau des ursprünglichen Release-Schemas.

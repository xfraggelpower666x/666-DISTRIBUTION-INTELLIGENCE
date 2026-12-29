# 666-DISTRIBUTION-INTELLIGENCE
666 DISTRIBUTION INTELLIGENCE

Eigenständiges lokales Release- und System-Management für 666SOUNDsDESIGn.

**Version 0.2.0-candidate — offline getesteter Kandidat; keine produktive Providerfreigabe.** Node.js >= 20, keine npm-Abhängigkeiten, kein Cloud- oder DistroKid-Zugriff. Keine Zugangsdaten erforderlich. Das Original-README bleibt in seiner Bedeutung erhalten.

## Lokaler Einstieg (Windows PowerShell)

```powershell
node --version
npm test
node src/cli.mjs status
node src/cli.mjs init ./work
node src/cli.mjs audit ./work/release.json
node src/cli.mjs repair-plan ./work/release.json
# SHA-256 aus dem Repair-Plan übernehmen:
node src/cli.mjs repair-apply ./work/release.json <sha256>
node src/cli.mjs audit-system
node src/cli.mjs freeze
# Freeze-ID aus erfolgreichem Freeze übernehmen:
node src/cli.mjs backup <freeze-id>
node src/cli.mjs verify <freeze-id>
node src/cli.mjs audit-system <freeze-id>
node src/cli.mjs recover-candidate <freeze-id> ./recovery-candidate
node src/mcp.mjs
```

Die Beispiel-Release-Datei ist absichtlich nicht veröffentlichungsfähig. Erst tatsächliche Dateien, Rechte, Credits und Deklarationen ergänzen. Audio und Cover liegen relativ zum Release-Manifest im eigenen Arbeitsordner. Audit prüft Metadaten, Medien-Signaturen, Cover-Abmessungen, Dateiidentität und Duplikate innerhalb eines Albums; kein vollständiger Audio-Decoder, keine externe Store-Verifikation.

## Governance

- **Audit** ist lesend. Fehler werden mit Code und Fundstelle gemeldet.
- **Repair** bietet ausschließlich nachvollziehbare Whitespace-Korrekturen an; der Original-Hash muss übereinstimmen. Apply schreibt eine separate Kandidatendatei, nie das Original.
- **Freeze** führt die eigene Regression aus; nur bei Exit 0 wird eine neue Systemkopie mit SHA-256-Manifest erzeugt. Freeze bedeutet lokale Code-Sicherung, nicht DistroKid-Freigabe.
- **Backup / ZIP** erstellt eine separate, integritätsgeprüfte Kopie des eingefrorenen Systems und ein ZIP mit Prüfsumme. Kein Überschreiben bestehender Sicherungen.
- **Audit-system** vergleicht verwaltete Dateien optional mit einem Freeze; **Recover-candidate** erstellt nur eine neue, getrennte Recovery-Kopie. Keine automatische Rücksetzung.
- **Verify** prüft alle eingefrorenen Dateien, Backup-Kopie und ZIP, sofern vorhanden.
- System-ZIP enthält Code, Tests, Dokumentation und Freeze-Evidenz, **keine privaten Releases, Audio-Dateien, Secrets oder Kontodaten**. Private Medien müssen separat gesichert werden.
- **MCP** ist ein rein lokaler stdio-Adapter für Status, Metadatenprüfung und Repair-Plan. Keine Live-Providerfunktionen.
- Live-Adapter, Veröffentlichungen, Downloads, Kosten und automatisches Abhaken rechtlicher Erklärungen sind nicht implementiert.
- Native Handoffs sind Daten, keine Trigger. Kein fremdes System wird aktiviert.

Die Online-Quellen zum DistroKid-Formular wurden ausschließlich für einen Vor-Audit betrachtet. Kein fremder Code wurde übernommen. Die tatsächlichen ZIP-Vorlagen blieben wegen fehlendem lokalen Zugriff ungeprüft.

Siehe [Architektur](docs/ARCHITECTURE.md), [Abnahme](docs/ACCEPTANCE.md), [Evidenz](docs/EVIDENCE.md) und [Systemmanifest](SYSTEM.json).

## DistroKid Formularintelligenz R02

```powershell
node src/cli.mjs form-init ./work/release.json ./work/release.form.json
node src/cli.mjs form-audit ./work/release.json ./work/release.form.json
node src/cli.mjs form-repair-plan ./work/release.form.json
node src/cli.mjs form-repair-apply ./work/release.form.json <sha256>
```

Siehe [Formular-Evidenz R02](docs/DISTROKID_FORM_EVIDENCE_R02.md). Originale Release-Schema-v1-Dateien bleiben gültig. Manuelle Provider-Freigabe bleibt ausschließlich außerhalb des Systems.

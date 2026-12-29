# DistroKid Formularintelligenz R02 — beobachtete Struktur

Quelle: 15 vom Creator bereitgestellte Formular-Screenshots (Chat, 29.12.2026), visuell geprüft. Keine Live-API, keine DOM-Selektoren, keine Kontodaten oder Screenshots im öffentlichen Repository.

## Semantisches Mapping

| Beobachtung | Eigenständige Datenfelder |
|---|---|
| 26 ausgewählte Dienste, 35 Songs | stores, trackCount (35 ist Beobachtung, kein bestätigtes Maximum) |
| Bereits veröffentlicht | previouslyReleased, originalReleaseDate |
| Künstlerprofil für Spotify, Apple Music, YouTube Music, Instagram, Facebook | artistMappings; manuelle Zuordnungsbestätigung, keine Konto-IDs |
| Releasedate, Label, Albumtitel | bestehendes Release-Manifest |
| Sprache, primäres und sekundäres Genre/Subgenre | language, primaryGenre/primarySubgenre, secondaryGenre/secondarySubgenre |
| Album 5,99 USD, Track 0,69 USD | albumPriceCents, priceCents; Beispielwerte, keine Zusatzkosten |
| Artwork und überwiegende KI-Generierung | Release-cover, artworkAiGenerated |
| Titel/Version/Featured/ISRC | Trackbindung, versionType, versionTitle, featuredArtists, isrc |
| Audio, Dolby Atmos | audio, dolbyAtmos, atmosAudio; Atmos blockiert bis eigener Medienprüfer |
| Original/Cover, Songwriter, Explicit/Instrumental | originalSong, songwriterRoles, explicit, instrumental |
| KI Musik, Lyrics, gesamtes Audio, Persona | aiGenerated, aiParts, aiPersona |
| Vorschauclip | previewMode, previewSeconds; Startzeit nicht gegen Audiodauer geprüft |
| Apple Music Performer-/Producer-Credits | performerRoles, producerRoles je Track |
| Extras, Gesamtbetrag 0 USD | paidExtras leer, observedTotalCents = 0 nach eigener manueller Kontrolle |
| Pflichtkästchen, Fortsetzen | acknowledgments als manuelle Angaben, kein automatisches Akzeptieren oder Einreichen |

Die Screenshots sind ein einzelner beobachteter Formularzustand, kein offizieller API-Vertrag und keine dauerhafte Preisliste. Die Entwurfsvorschläge 599/69 Cent, English und Store-Liste sind editierbar, nicht als universell gültig bestätigt. Albumpreis darf Trackpreissumme nicht übersteigen. Preisoptionen, Genre-IDs, externe Profile, aktuelle Nutzungsbedingungen und tatsächliche Zusatzkosten können nur im autorisierten manuellen Providerablauf bestätigt werden.

## Verwendung

- form-init: erzeugt eine getrennte lokale Formular-Datei mit Bindung an exakte Release-Bytes (SHA-256).
- form-audit: prüft Formular + Release-Metadaten + lokalen Medien-Audit. Rechte, AI, Profile, frühere Veröffentlichung und Kosten bleiben offen, bis der Nutzer sie selbst einträgt.
- form-repair-plan / form-repair-apply: nur definierte Whitespace-Korrekturen, Hash-Lease, neues Kandidatendokument. Kein Original-Overwrite, keine Änderung von Kosten, Rechten, Trackdeklarationen oder Bindung.
- distribution_form_audit via MCP: rein semantischer Audit des übergebenen JSON; die Bindung bezieht sich auf den vom Client übergebenen Hash, nicht auf geprüfte Dateibytes.

Draft-Dateien werden lokal gehalten; keine personenbezogenen Daten, Zahlungsinformationen oder Live-Formularbilder auf GitHub. Kein Livezugriff, kein Upload, kein Kauf, kein Vertragsabschluss, kein Audio-Download. Keine automatisierte Freigabe. Audit-PASS ist ausschließlich Offline-Preflight.

# Filformatet .egenstemme

*Det burde være gratis å snakke.*

EgenStemme låser ikke brukerens oppsett inne. Sikkerhetskopifilen har et åpent, dokumentert format,
så hvem som helst kan lese den ut igjen med passordet – også uten EgenStemme.

## Oppbygging (binær)

| Byte | Innhold |
| --- | --- |
| 0–9 | Teksten `EGENSTEMME1` (ASCII) |
| 10 | `1` hvis innholdet er gzip-komprimert, ellers `0` |
| 11–26 | Salt (16 byte) |
| 27–38 | IV (12 byte) |
| 39– | Chiffertekst, AES-GCM 256 bit |

Nøkkelen lages fra passordet med PBKDF2-SHA-256, 600 000 iterasjoner, med saltet over.

## Innhold etter dekryptering

Vanlig UTF-8 JSON:

```json
{
  "format": 1,
  "appVersion": "0.x",
  "createdAt": "ISO-dato",
  "profile": { "...innstillinger, uten voksenkoden..." },
  "board":   { "pages": { "home": { "name": "Hjem", "cols": 6, "rows": 6, "cells": [ { "label": "vil", "cls": "v", "action": { "type": "word" } } ] } } },
  "media":   [ { "id": "...", "kind": "photo|audio", "type": "image/jpeg", "data": "base64" } ]
}
```

- `board.pages` er alle sidene. En celle med `action.type = "folder"` peker til en annen side med `action.target`.
- `media` er egne foto og lydopptak, base64-kodet.
- Voksenkoden følger aldri med filen.

Med dette kan oppsettet flyttes til et annet verktøy eller leses av et enkelt skript, uten lisens og uten leverandør.

---

*Det burde være gratis å snakke.*

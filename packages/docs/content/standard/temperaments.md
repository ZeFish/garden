---
title: Design Temperaments
order: 3
description: The six predefined visual presets and what each one enforces.
permalink: design/temperaments
tags:
  - manual
type: note
publish: true
garden-url: https://francisfontaine.com/4-graphics/temperaments
garden-short: https://stnd.gd/35oeyn
created: 2026-07-04 12:28
modified: 2026-08-10T12:13:49.629Z
---

# Design Temperaments

The layout adapts to visual presets called **Temperaments**. Each one enforces distinct font stacks, background behaviors, color harmonies, and typographic scales.

To avoid cognitive overload while retaining typographic depth, the system curates **6 Classical Temperaments** alongside **2 Functional Companions** for the Web Writer and core reading experience, while preserving the full suite of 34 themes in `@stnd/themes` across the broader ecosystem.

## The 6 Classical Temperaments

| ID | Theme Key | Name / Persona | Typographic Stack | Aesthetic Mood & Target Use-case |
| :--- | :--- | :--- | :--- | :--- |
| `01` | `humanist` | **Humanist** | Serif: `Newsreader`, Sans: `Inter` | Warm hues, cream paper tone, generous vertical cadence. The canonical voice for personal essays, letters, and thoughtful narratives. |
| `02` | `book` | **Book** | Serif: `EB Garamond` / `Source Serif 4` | Classical French and literary book typography, drop caps, and strict proportional margins. Target: long-form memoirs and literature. |
| `03` | `frank` | **Frank** | Sans: `Futura Now` / Bold Grotesque | Heavy editorial weight, brutalist contrast, assertive headings. Target: opinion pieces, manifestos, and bold critical essays. |
| `04` | `calm` | **Calm** | Serif: `Literata`, Sans: `Lexend` | Soft muted palette, spacious line-height, and low cognitive noise. Target: evening reflection, poetry, and focused reading. |
| `05` | `documentation` | **Documentation** | Serif: `IBM Plex Serif`, Sans: `iA Writer Quattro`, Mono: `Berkeley Mono` | Structured clarity, refined blue accents, engineered documentation cadence. Target: developer journals, code architectures, and technical specs. |
| `06` | `occult` | **Occult** | Serif: `Instrument Serif`, Dark palette | Deep dark tones, arcane gold accents, high contrast night atmosphere. Target: esoteric explorations, nocturnal notes, and philosophy. |

## The 2 Functional Companions

| ID | Theme Key | Name / Persona | Special Capability |
| :--- | :--- | :--- | :--- |
| `+1` | `eink` | **E-Ink** | Pure 1-bit high-contrast black & white rendering. Strips all blurs and drop shadows for optimal battery life and readability on reflective e-paper displays. |
| `+2` | `dyslexia` | **Dyslexia** | Employs `OpenDyslexic` weighted letterforms with enlarged tracking and heightened word spacing to relieve visual crowding. |

---

## The Broader Theme Engine (`@stnd/themes`)

While the primary interfaces highlight these 8 canonical choices, the underlying `@stnd/themes` package maintains 34 specialized themes (such as `international`, `blueprint`, `manifeste`, `academic`, `venetian`, and `claude`). 

Through the multi-target build pipeline (`pnpm --filter @stnd/themes build`), every theme is compiled unidirectionally to:
- **Web & Standard Garden** (native CSS custom properties and Astro modules)
- **Obsidian Atelier** (vault CSS snippet sync)
- **Zed Editor** (`.json` themes)
- **VS Code** (light & dark color theme extensions)
- **Reveal & HomeAssistant** (`Theme.swift` and `homeassistant.yaml`)

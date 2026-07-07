---
name: note-design
description: Customize the design tokens / look of a single Obsidian note in Francis's Atelier vault (stnd-obsidian theme engine). Use when the user asks to restyle, theme, reskin, change fonts/colors/spacing, "make this note look like X", apply a theme, or tune typography/color/rhythm on a note. Knows the ~36 named themes, the full token set (FM key === CSS var), the self-hosted local fonts, cssclasses modifiers, and the safe frontmatter-merge script.
disable-model-invocation: false
tags: [kernel]
---

# Skill : Note Design (stnd-obsidian tokens)

Restyle **une note** du vault Atelier via le moteur `stnd-obsidian`. Les notes
publient aussi sur **standard.garden**, donc le même frontmatter pilote Obsidian,
le web et les builds statiques.

> **Principe fondateur :** une clé de frontmatter *est* le nom de la variable CSS
> moins le `--`. Pas de préfixe, pas de traduction.
> `font-header: "Fern"` → `--font-header: "Fern" !important`.

Sources de vérité (à relire si le système a évolué) :
- Tokens : `apps/stnd-obsidian/TOKENS.md`
- Thèmes : `apps/stnd-obsidian/src/themes.generated.js` (+ `packages/themes/*/tokens.yaml`)
- Fonts locales : `packages/fonts/`
- Guide note complet : `Atelier/Kernel/Guide/getting-started-customization.md`

---

## Workflow

1. **Lire la note** d'abord — repérer le frontmatter existant (toujours éditer
   *dedans*, jamais dupliquer une clé ni ajouter un 2ᵉ bloc — règle de Francis).
2. **Choisir le bon niveau** (voir ci-dessous) : thème nommé → graines → tokens fins.
3. **Appliquer** les modifications directement dans le frontmatter de la note en utilisant les outils d'édition de fichiers (`replace_file_content`).
4. **Vérifier** que le YAML reste valide.

⚠️ Le vault n'a **pas de git** : fais une sauvegarde temporaire si tu modifies de grands pans de la note, ou procède par petites modifications chirurgicales.

---

## Les 3 niveaux de contrôle

### 1. Thème nommé — un reskin complet en une ligne
```yaml
theme: book
```
Applique d'un coup palette (light+dark) + fonts + ratio. **C'est presque toujours le bon premier geste.** Catalogue plus bas.

### 2. Graines — retouche rapide (theme-agnostique, light+dark à la fois)
```yaml
accent: "#b45309"
foreground: "#1c1917"
background: "#faf7f2"
```
Plus `font-text`, `font-header`, `optical-ratio` pour ajuster vite sans tout refaire.

### 3. Tokens fins — contrôle total
N'importe quelle clé du tableau ci-dessous. **Les tokens du frontmatter gagnent toujours** sur le thème (injectés en dernier, `!important`).

---

## Référence des tokens

> Chaque couche doit être activée dans **Réglages du plugin → Typography / Color / Vertical Rhythm** pour avoir un effet visuel (le token est écrit quoi qu'il arrive).

### Typographie
| Clé | Contrôle |
|---|---|
| `font-text` | Police du corps (auto-import Google si non locale) |
| `font-header` | Police des titres H1–H6 |
| `font-monospace` | Police du code |
| `font-interface` | Police de l'UI Obsidian |
| `optical-ratio` | Échelle modulaire (`1.25` tierce, `1.333` quarte, `1.618` doré) |
| `font-density` | Multiplicateur d'interligne du corps |
| `line-width` | Largeur max de ligne (`35rlh`, `680px`…) |
| `font-weight` / `font-weight-bold` | Graisses du corps |
| `font-header-weight` | Graisse des titres |
| `font-header-letter-spacing` | Interlettrage des titres (`-0.025em`) |
| `font-header-line-height` / `font-header-style` | Interligne / `italic` des titres |
| `font-feature` / `font-variation` | Features OpenType / axes variables (corps) |
| `font-header-feature` / `font-header-variation` | idem pour les titres |

### Couleurs
| Clé | Contrôle |
|---|---|
| `color-light-foreground` / `-background` / `-accent` | Couleurs mode clair |
| `color-light-{red,orange,yellow,green,cyan,blue,purple,pink}` | Palette clair |
| `color-dark-*` | Idem mode sombre (même structure) |
| `foreground` / `background` / `accent` | Graines : override les 2 modes |
| `color-accent` / `color-header` / `color-bold` / `color-italic` | Sémantiques |

### Rythme vertical
| Clé | Contrôle |
|---|---|
| `margin` | Unité d'espacement de base (`1rlh`, `1.5rem`) |
| `margin-block` | Multiplicateur de séparation des blocs (défaut `2`) |

### Valeurs — règles
- Nombres (`optical-ratio: 1.25`, `font-density: 1.8`, `margin-block: 2.5`) → **sans guillemets**.
- Tout ce qui a une espace, une virgule, un `#` ou une unité → **entre guillemets** (`font-text: "EB Garamond"`, `accent: "#b45309"`, `line-width: "38rlh"`).

---

## Catalogue des thèmes (`theme:`)

**Lecture / longform**
- `book` — Fern, papier chaud crème, accent rouge. *Essais, lecture longue.*
- `editorial` — Literata + Tiempos Headline. *Magazine, longform soigné.*
- `reflexion` — Source Serif 4, brun calme et muet. *Journal, introspection.*
- `manifeste` — Joly + Tiempos Headline, élégant. *Texte-déclaration.*
- `humanist` — Instrument Sans + Kalice, accent orange chaud.
- `mariage` — Kalice + Instrument Sans, ratio large, raffiné.
- `claude` — Ibarra Real Nova + MonoLisa, crème chaude (la vibe de cet assistant 😉).

**Technique / système**
- `technical` — tout en Berkeley Mono, bordure bleue. *Docs, code.*
- `kernel` — MonoLisa + titres Fraunces, technique-mais-chaud.
- `mono` — Sohne Mono, plat, titres ultra-contrastés. *Notes brutes.*
- `documentation` — bleu, UI de doc. `dev` — thème de debug (bordure rouge), éviter.

**Visuel / photo**
- `gallery` — Diatype, noir minimal. *Notes images-first.*
- `forest` — police Forrest, terreux vert/jaune. *Nature, plein-air.*
- `paper` — Courier Prime + Futura Now, machine à écrire.
- `occult` — Fern, sombre, or mystique. `baroque` — Jimmy Serif + Brixton, ornemental.

**Suisse / grille**
- `swiss` / `international` — Diatype + Inter, grille serrée, accent rouge.
- `gallery`, `contrast` (accessibilité max noir/blanc), `clean` (minimal).

**Académique / accessible**
- `academic` — Source Serif 4, accent bleu, sidenotes.
- `dyslexia` — Atkinson Hyperlegible. `contrast` — contraste maximal.

**Autres** : `calm` (Quicksand doux), `apex`, `avantgarde`, `frank`, `blueprint`, `venetian`, `newspaper`, `botanist`, `chalky`, `system`, `2064`, `adrien` (ludique, pour les enfants). Liste complète et exacte : `apps/stnd-obsidian/src/themes.generated.js`.

---

## Fonts locales (self-hosted — préférer celles-ci, pas d'import Google)

Disponibles dans `packages/fonts/`. Utiliser le **nom de famille** comme valeur (`font-text: "Fern"`).

- **Sans** : Inter (Inter), Instrument Sans, Cargo Diatype (Diatype), Sohne, Helvetica Now, Avenir Next, Quicksand, National Park, Univers Next, Montserrat, Lexend
- **Serif** : Fern, Kalice, Joly, EB Garamond, Source Serif 4, Tiempos Headline, Literata, Newsreader, Fraunces, Baskerville, Bookerly, Instrument Serif, Inferi Roman, Century Expanded
- **Mono** : MonoLisa, Berkeley Mono, IBM Plex Mono, JetBrains Mono, Sohne Mono, Monaspace Xenon, Monosten, Monostein Pro, Maple, Courier Prime, Helvetica Mono
- **Display** : Forrest, Kalice, CalSans, Avant Garde Pro, Bauhaus Pro, Heyam, Hello Headline, Brixton (Pro), Wonder, Herbus, Graveur, Marauder, Gnomon, Bright Morning
- **Accessible** : Atkinson Hyperlegible Next, Atkinson Hyperlegible Mono, Andika, OpenDyslexic

Si une font **n'est pas** locale, l'importer via `styles:` :
```yaml
styles:
  - "https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;1,400&display=swap"
font-text: "Lora, serif"
```

---

## `cssclasses` (modificateurs de mise en page)

Liste dans le frontmatter ; ajoute la classe `cssclass-{name}` sur `<body>`.
Utilisés dans le vault : `full-width`, `img-max`, `indent`, `max`, `manifeste`, `forest`, `mono`, `standard`, `reflexion`, `gaspesie`.

Layout riche dans le corps (web) via la syntaxe `::` : `::hero`, `::feature`, `::columns 2`, `::split 8/4`, `::cards`, `::gallery`, `::callout tip … ::end`.
Détail : guide de customisation.

---

## Édition sûre du Frontmatter

Pour appliquer ou fusionner des tokens dans une note :
1. Repère le bloc YAML en haut de la note (entre `---` et `---`).
2. S'il n'existe pas, crée-le avec `write_to_file`.
3. S'il existe, utilise `replace_file_content` pour modifier les clés ou en ajouter.
4. **Ne duplique jamais une clé.** Si elle existe déjà, remplace sa valeur.
5. Respecte les types (nombres et booléens bare, chaînes de caractères complexes entre guillemets doubles).

### Ajout/modification de clés de liste (`cssclasses`, `tags`, etc.) :
Tu peux ajouter des éléments soit sous forme de tableau inline :
```yaml
cssclasses: [full-width, manifeste]
```
Soit sous forme de liste indentée :
```yaml
cssclasses:
  - full-width
  - manifeste
```
Veille à ne pas écraser les éléments existants lors de la fusion.

---

## Recettes rapides

- *« Donne-lui un air de livre »* → `theme: book`
- *« Plus calme / journal »* → `theme: reflexion`
- *« Comme un manifeste »* → `theme: manifeste` (+ `cssclasses: manifeste`)
- *« Technique / doc »* → `theme: technical`
- *« Juste changer l'accent »* → `accent: "#..."`
- *« Texte plus aéré »* → `font-density: 1.7`, `optical-ratio: 1.25`
- *« Photo / pleine largeur »* → `theme: gallery` + `cssclasses: full-width`

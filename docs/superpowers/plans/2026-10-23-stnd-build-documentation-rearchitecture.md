# Master Plan: Restructuration de la Documentation `stnd.build`

> **Date** : 2026-10-23  
> **Auteur** : Francis Fontaine & Antigravity  
> **Statut** : Cadré & Prêt pour exécution (Gemini Argon)  
> **Cible** : `apps/stnd.build` & `packages/*`

---

## 1. Diagnostic & Problème Fondamental

La documentation de `stnd.build` a historiquement été générée du point de vue de la structure du disque (du compilateur) plutôt que du modèle mental du développeur :

1. **Le paradoxe CSS / Utilitaires** :
   - Les pages CSS (`/manual/css/typography`, `/manual/css/color`, etc.) sont générées à partir des commentaires SCSS bruts (`_standard-*.scss`), ne documentant que les variables `@property`.
   - Les classes utilitaires concrètes (`.text-sm`, `.flex-far`, `.p-2`) sont toutes concentrées dans un seul fichier généré (`_standard-50-utilities.scss`) qui devient une unique page monolithique `/manual/css/utilities` de près de 1 000 lignes.
   - **Conséquence** : quand un développeur cherche la taille de texte, il va sur `css/typography` où `.text-sm` n'apparaît même pas. Et pour Flexbox ou l'espacement, il n'existe aucune page dédiée.
2. **Le paradoxe des Packages** :
   - Les 25 paquets du monorepo sont exposés sous `/manual/reference/<package>` sous la forme de leur `README.md` brut.
   - Ces READMEs s'adressent à des mainteneurs de packages (spécifications techniques, historique, tests) au lieu de répondre aux questions du développeur d'application :
     - *« Comment j'ajoute une commande dans le Launcher ? »* (`@stnd/launcher`)
     - *« Comment j'écoute ou j'enregistre un hook ? »* (`virtual:stnd/hooks`)
     - *« Comment je crée un module ? »* (`@stnd/core`, `modules/*`)
     - *« Comment je crée un thème avec 2 graines OKLCH ? »* (`@stnd/themes`)
     - *« Comment je charge et parse du Markdown ? »* (`@stnd/press`)

---

## 2. L'Architecture Cible : Les 2 Moteurs d'Action

L'information doit être scindée en deux grands moteurs orientés **Intentions** :

```mermaid
flowchart TD
  subgraph M1["MOTEUR 1 : DESIGN & CSS (Par Intention Visuelle)"]
    direction TB
    C1["Typography & Tailles de texte<br><i>.text-sm ↔ var(--scale-d2) ↔ Rendu</i>"]
    C2["Flexbox & Alignement<br><i>.flex, .flex-col, .flex-far, .center-content</i>"]
    C3["Grille Suisse & Colonnes<br><i>.grid, .col-1..12, .sm:col-*</i>"]
    C4["Rythme, Espacement & Padding<br><i>.p-*, .gap-*, var(--space-*), var(--baseline)</i>"]
    C5["Surfaces, Couleurs & Contrastes<br><i>.bg-surface, .bg-sunken, .text-muted</i>"]
    C6["Prose & Colonne de lecture<br><i>.prose, .max-w-prose, .wide, .narrow</i>"]
  end

  subgraph M2["MOTEUR 2 : FRAMEWORK & CAPACITÉS (Le Developer Playbook)"]
    direction TB
    P1["Modules & Architecture<br><i>Créer un module vertical-slice, index.module.js</i>"]
    P2["Catalogue des Hooks<br><i>stnd:base, launcher:action, zones UI & actions</i>"]
    P3["Thèmes & OKLCH<br><i>tokens.yaml, les 2 graines, build-tokens.mjs</i>"]
    P4["Launcher & Palette de commandes<br><i>Raccourcis clavier, actions, recherche</i>"]
    P5["Markdown, AST & Press<br><i>Parsing, wikilinks, metadata</i>"]
    P6["Composants UI & Layouts<br><i>Dialog, Toast, Accordion, Base, Header</i>"]
    P7["Edge, Auth & Cloudflare<br><i>D1, R2, Better-Auth, bindings</i>"]
  end
```

---

## 2. La Hiérarchie Réelle : Qu'est-ce que le Framework "Pur et Dur" ?

Pour dissiper la confusion d'une liste plate de 26 paquets, l'écosystème Standard est formellement hiérarchisé en **3 cercles concentriques** :

```mermaid
flowchart TD
  subgraph C1["1. LE CŒUR INVIOLABLE (Le Framework Pur et Dur)"]
    direction LR
    K1["@stnd/core & modules<br><i>L'Engine de modules, hooks virtuels, config</i>"]
    K2["@stnd/styles & themes<br><i>Design tokens, Swiss grid, OKLCH, 34 thèmes</i>"]
    K3["@stnd/ui & layout<br><i>Primitives d'interface, Base.astro, Header</i>"]
    K4["@stnd/press<br><i>Compilateur Markdown, wikilinks, AST</i>"]
  end

  subgraph C2["2. LES SUPER-POUVOIRS APPLICATIFS (Extensions Officielles)"]
    direction LR
    E1["@stnd/launcher<br><i>Palette de commandes Cmd+K, raccourcis</i>"]
    E2["@stnd/icon & fonts<br><i>Bibliothèque d'icônes SVG, Lottie, webfonts</i>"]
    E3["@stnd/cloudflare & account<br><i>Edge runtime, D1 SQLite, R2, Better-Auth</i>"]
    E4["@stnd/mcp<br><i>Serveur d'audit IA, linter des 8 lois</i>"]
  end

  subgraph C3["3. LES SATELLITES & OUTILS SPÉCIALISÉS (Plomberie & Expérimental)"]
    direction LR
    S1["@stnd/loader & ingest<br><i>Import Vault Obsidian, Notion, PDF/Word</i>"]
    S2["@stnd/log<br><i>Télémétrie & structured logging</i>"]
    S3["@stnd/client & dom<br><i>Scripts légers vanilla (zoom, copy button)</i>"]
    S4["@stnd/art<br><i>Générateur d'avatars seed-based Svelte 5</i>"]
    S5["@stnd/ai (paused) & @stnd/views (draft)<br><i>Expérimentations en cours</i>"]
  end

  C1 --> C2 --> C3
```

### Cercle 1 : Le Cœur Inviolable (4 Piliers)
Ce sont les paquets sans lesquels une application Standard ne peut pas exister :
1. **L'App Engine (`@stnd/core`, `@stnd/modules`)** : Gère le bootstrap Astro (`standard()`), la compilation des tranches verticales (`modules/*`), les hooks universels (`virtual:stnd/hooks`) et le respect des 8 Lois.
2. **Le Système Visuel (`@stnd/styles`, `@stnd/themes`)** : Le reset sémantique (Layer 1), la grille suisse (Layer 2), l'échelle typographique mathématique, et le moteur OKLCH dérivé des 2 graines (`tokens.yaml`).
3. **Les Primitives d'Interface (`@stnd/ui`, `@stnd/layout`)** : Les composants zéro-dépendance (`Dialog`, `Toast`, `Accordion`) et les squelettes de page (`Base.astro`, `Header.astro`).
4. **Le Moteur Éditorial (`@stnd/press`)** : La raison d'être du framework : traiter le Markdown, le frontmatter, les wikilinks `[[Note]]` et l'AST en tant que citoyens de première classe.

### Cercle 2 : Les Super-Pouvoirs Applicatifs
Ce qui transforme un simple site en une application de classe mondiale :
* **Palette de commande (`@stnd/launcher`)** : Recherche globale et raccourcis clavier unifiés.
* **Actifs Visuels (`@stnd/icon`, `@stnd/fonts`)** : Gestionnaire typographique et 130+ icônes optimisées.
* **Edge & Sessions (`@stnd/cloudflare`, `@stnd/account`)** : Persistance D1/R2 et authentification moderne.
* **Vérification Machine (`@stnd/mcp`)** : L'ange gardien IA qui audite le code et applique les invariants.

### Cercle 3 : Les Satellites & Outils Spécialisés
Briques spécifiques d'importation (`@stnd/ingest`, `@stnd/loader`), de télémétrie (`@stnd/log`), micro-utilitaires DOM (`@stnd/dom`, `@stnd/client`) ou modules de labo.

---

## 3. Invariant & Règle d'Or : "Zero Orphan Token, Zero Orphan Utility"

L'un des plus grands atouts de Standard réside dans ses tests de conformité stricts (comme `studio-coverage.test.mjs` qui vérifie que chaque token a un mockup dans le Studio).

Cette même rigueur est appliquée à la documentation :
1. **Couverture à 100% sans exception** :
   - Chacun des 284 tokens déclarés (`tokens.yaml` et `_standard-01-token.scss`) doit appartenir à **une section intentionnelle canonique**.
   - Chacune des ~960 classes générées (`_standard-50-utilities.scss` et `_standard-04-grid.scss`) doit être répertoriée dans sa section d'intention correspondante.
   - Aucun token ni aucune classe ne doit être "orphelin" ou exister uniquement dans un dump généré obscur.
2. **Test de conformité automatisé (`coverage-docs.test.mjs`)** :
   - Un test unitaire scannera l'ensemble des tokens et classes réelles du paquet `@stnd/styles` et s'assurera qu'ils sont tous indexés dans la matrice documentaire.
   - Si un développeur ou un agent ajoute un token ou une classe utility dans `@stnd/styles` sans lui donner sa place dans la documentation, **le build échoue**.

---

## 4. Spécification détaillée du Moteur 1 (CSS par Intention)

Chaque page CSS doit obligatoirement proposer un tableau **Pierre de Rosette** mettant en vis-à-vis :
1. L'intention fonctionnelle
2. La classe HTML (`utility`)
3. Le token CSS/SCSS (`var(--...)`)
4. L'aperçu visuel ou l'équivalence

### 3.1. Typography & Text Scale (`stnd.build/typography`, `stnd.build/text`, `stnd.build/scale`)
* **Tableau complet des tailles** :
  - `3xs` $\rightarrow$ `.text-3xs` / `.text-scale-d5` $\leftrightarrow$ `var(--scale-d5)` (~9px)
  - `2xs` $\rightarrow$ `.text-2xs` / `.text-scale-d4` $\leftrightarrow$ `var(--scale-d4)` (~10px)
  - `xs` $\rightarrow$ `.text-xs` / `.text-scale-d3` $\leftrightarrow$ `var(--scale-d3)` (~11px)
  - `sm` $\rightarrow$ `.text-sm` / `.text-scale-d2` $\leftrightarrow$ `var(--scale-d2)` (~13px)
  - `base` $\rightarrow$ `.text-base` / `.text-scale` $\leftrightarrow$ `var(--scale)` (`1rem` fluid base)
  - `lg` $\rightarrow$ `.text-lg` / `.text-scale-2` $\leftrightarrow$ `var(--scale-2)` (~19px)
  - `xl` $\rightarrow$ `.text-xl` / `.text-scale-3` $\leftrightarrow$ `var(--scale-3)` (~23px)
  - `2xl` à `6xl` $\rightarrow$ `.text-2xl` à `.text-6xl` $\leftrightarrow$ `var(--scale-4)` à `var(--scale-8)`
* **Polices & Graisses** :
  - `.font-sans` $\leftrightarrow$ `var(--font-sans)`
  - `.font-mono` $\leftrightarrow$ `var(--font-mono)`
  - `.font-serif` $\leftrightarrow$ `var(--font-serif)`
  - `.font-bold`, `.font-normal`, `.font-light`
* **Alignement & Casse** :
  - `.text-left`, `.text-center`, `.text-right`, `.text-justify`
  - `.uppercase`, `.lowercase`, `.capitalize`, `.ellipsis`

### 3.2. Flexbox & Alignements (`stnd.build/flex`)
* **Dispositions** : `.flex`, `.flex-col`, `.flex-row`, `.flex-wrap`, `.flex-nowrap`, `.flex-1`
* **Alignements critiques** :
  - `.flex-far` : Écarte les enfants aux extrémités (`justify-content: space-between`). C'est le pattern de barre d'outils / header standard.
  - `.flex-center` / `.center-content` : Centre horizontalement et verticalement.
  - `.flex-right`, `.flex-left` : Pousse le flux à droite ou à gauche.
  - `.items-center`, `.items-start`, `.items-end`, `.items-baseline`.

### 3.3. Grille Suisse & Colonnes (`stnd.build/grid`)
* **Grille de 12 colonnes** :
  - `.grid` (active la grille suisse avec gouttière fluide `--column-gap`).
  - `.col-1` à `.col-12` (largeur en colonnes sur desktop).
  - Responsive : `.sm:col-1` à `.sm:col-12` (override pour écrans $\le 768\text{px}$).
* **Recettes clés** :
  - Grille 3 cartes : `.grid.gap-2` contenant des `.col-4.sm:col-12`.
  - Layout 2/3 + 1/3 (Article + Sidebar) : `.col-8.sm:col-12` et `.col-4.sm:col-12`.

### 3.4. Espacement & Rythme (`stnd.build/spacing`, `stnd.build/rhythm`)
* **Paddings et Marges** :
  - T-shirt : `.p-xs`, `.p-sm`, `.p-base`, `.p-lg`, `.p-xl` $\leftrightarrow$ échelle optique.
  - Numérique (unités de rythme mathématiques) : `.p` (1 unité), `.p-2` (2 unités) à `.p-12`.
  - Fractions : `.p-half`, `.p-trim`.
  - Directions : `pt-`, `pb-`, `pl-`, `pr-`, `px-`, `py-`, `mx-auto`, `my-auto`.
* **Gaps** :
  - `.gap`, `.gap-2`, `.gap-4`, `.gap-compact` (`var(--gap-compact)`).
* **Règle d'or** : Utiliser `.gap-*` sur le parent (`.flex` ou `.grid`), jamais de marge sur les enfants.

### 3.5. Surfaces & Couleurs (`stnd.build/color`, `stnd.build/surfaces`)
* **Arrière-plans** :
  - `.bg-background` $\leftrightarrow$ `var(--color-background)` (fond de page).
  - `.bg-surface` $\leftrightarrow$ `var(--color-surface)` (cartes, panneaux).
  - `.bg-sunken` $\leftrightarrow$ `var(--color-sunken)` (champs de saisie, zones en creux).
  - `.bg-accent` $\leftrightarrow$ `var(--color-accent)` (boutons primaires, highlights).
* **Textes** :
  - `.text-primary` $\leftrightarrow$ `var(--color-foreground)` (texte principal).
  - `.text-muted` $\leftrightarrow$ `var(--color-text-muted)` (secondaire, dates).
  - `.text-subtle` $\leftrightarrow$ `var(--color-text-subtle)` (tertiaire, bordures discrètes).
  - `.text-accent` $\leftrightarrow$ `var(--color-accent)`.

---

## 4. Spécification détaillée du Moteur 2 (Le Developer Playbook)

Chaque guide de brique ou de paquet doit adopter la structure **"3-Tiers"** :
1. **Tier 1 - TL;DR (3 lignes)** : Le copier-coller pour l'utiliser immédiatement.
2. **Tier 2 - Les 3 à 5 recettes du quotidien** : Réponses directes aux questions "How do I...".
3. **Tier 3 - Référence & Invariants** : Liens vers les erreurs diagnostiques, types TypeScript, et doc détaillée.

### 4.1. Guide "Créer un Module" (`stnd.build/module`, `stnd.build/modules`)
* **Fichier clé** : `modules/<nom>/index.module.js`.
* **Recette minimale** :
  ```javascript
  export default {
    id: "mon-feature",
    routes: [
      { path: "/ma-page", entrypoint: "./routes/index.astro" }
    ],
    styles: ["./styles/feature.scss"]
  };
  ```
* **Loi #4 (Inviolable)** : Un module feature ne doit JAMAIS importer un autre module feature sibling. Il importe uniquement `modules/core/` ou `@stnd/*`.

### 4.2. Guide "Catalogue des Hooks" (`stnd.build/hooks`, `stnd.build/hook`)
* **Zones UI standard** :
  - `stnd:base` : Injecté globalement dans le layout racine (toasts, modals).
  - `stnd:client` : Scripts et widgets montés côté client.
  - `stnd:header` / `stnd:footer` : Éléments de navigation.
* **Hooks d'actions** :
  - `launcher:action` : Commandes enregistrées dans le Launcher (Cmd+K).
  - `note:render` : Pipeline de post-traitement de note.
* **Règle fatale** : Un même nom de hook ne doit jamais mélanger de l'UI et de l'action (`diagnostic/hook-kind-mismatch`).

### 4.3. Guide "Créer un Thème" (`stnd.build/theme`, `stnd.build/themes`)
* **Fichier clé** : `packages/themes/<nom>/tokens.yaml`.
* **Les 2 graines OKLCH** :
  ```yaml
  color:
    light:
      background: "#ffffff"
      foreground: "#1a1a1a"
  ```
* **Génération** :
  ```bash
  node packages/themes/tools/build-tokens.mjs <nom>
  ```
* **Vérification** : `pnpm test:styles` valide automatiquement le contraste WCAG, la monotonie de l'échelle de surfaces et les attributs de mode.

### 4.4. Guide "Launcher & Raccourcis" (`stnd.build/launcher`)
* Comment déclarer une commande dans `index.module.js` avec icône, titre et raccourci clavier.
* Comment appeler l'API de recherche du launcher.

### 4.5. Guide "Markdown & Press" (`stnd.build/press`)
* Syntaxe `Press.fromGlob()`.
* Frontmatter standard et parsing des wikilinks `[[Lien]]`.

---

## 5. Intégration Système & Raccourcis Directs (php.net style)

Tous les nouveaux termes doivent être immédiatement résolus par [lookup-resolver.js](file:///Users/francisfontaine/Documents/GitHub/utopie/apps/stnd.build/modules/manual/lookup-resolver.js) :

| URL raccourcie | Destination de redirection |
| :--- | :--- |
| `stnd.build/flex` | Guide Flexbox & Alignements |
| `stnd.build/text`, `stnd.build/scale` | Guide Tailles de texte & Typographie |
| `stnd.build/spacing`, `stnd.build/gap` | Guide Espacement & Rythme |
| `stnd.build/grid`, `stnd.build/columns` | Guide Grille Suisse 12 colonnes |
| `stnd.build/surfaces`, `stnd.build/colors` | Guide Surfaces & Couleurs |
| `stnd.build/module`, `stnd.build/modules` | Recette Créer un Module |
| `stnd.build/hooks`, `stnd.build/hook` | Catalogue des Hooks |
| `stnd.build/theme`, `stnd.build/themes` | Recette Créer un Thème |
| `stnd.build/launcher` | Guide Launcher & Commandes |
| `stnd.build/press` | Guide Markdown & Press |

---

## 6. Découpage pour Exécution avec Gemini Argon

1. **Sprint 1 : Pages CSS par Intention**
   - Création des guides pratiques dédiés : `css/flex.md`, `css/spacing.md`, enrichissement de `css/typography.md`, `css/grid.md`, `css/color.md`.
   - Tableaux Pierre de Rosette Token $\leftrightarrow$ Utility $\leftrightarrow$ Rendu.
2. **Sprint 2 : Le Developer Playbook**
   - Mise à jour et structuration des guides `building-a-module.md`, `hooks.md`, et création de `creating-a-theme.md`.
3. **Sprint 3 : Quick Recipes des Packages**
   - Réécriture de l'en-tête des READMEs des 8 paquets majeurs (Launcher, Press, Icon, Log, Cloudflare, UI, Router, Core) au format 3-Tiers (TL;DR $\rightarrow$ Recettes $\rightarrow$ Référence).
4. **Sprint 4 : Raccordement Navigation & Recherche**
   - Ajout des raccourcis dans la barre latérale, validation des résolutions dans `lookup-resolver.js` et tests unitaires `tests/lookup.test.mjs`.

---
title: Press Typography — Syntax Guide
publish: false
visibility: public
garden-short: https://stnd.gd/5YVDAK
created: 2026-07-29T19:39:12.643Z
modified: 2026-08-06T03:02:57.796Z
---

# Système de Directives Typographiques (::syntax)

Le système `::syntax` fournit une notation simple et lisible pour concevoir des mises en page complexes directement dans vos fichiers Markdown. Inspiré de la syntaxe des callouts d'Obsidian et du modèle de composants MDX, il relie le texte brut et les structures HTML avancées.

## Philosophie

> « Le balisage doit être lisible par les humains, pas seulement par les machines. » — Tim Berners-Lee

Le système `::syntax` repose sur trois principes :

1. **Minimal** — Modifier le moins de lignes possible pour obtenir des mises en page riches.
2. **Lisible** — Les modèles sont auto-documentés et intuitifs.
3. **Composable** — Les structures peuvent être imbriquées et combinées naturellement.

## Types de Motifs

### 1. Paragraphes Intelligents (Smart Paragraphs)

Directives sur une seule ligne qui s'appliquent automatiquement au paragraphe suivant (sans avoir besoin de `::end`).

```markdown
::hero

Ce paragraphe s'affichera avec une typographie de taille "hero" (très grande).
```

**Disponible :**
- `::hero` — Paragraphe de taille Hero (très grand).
- `::full` — Paragraphe occupant toute la largeur.
- `::feature` — Paragraphe de taille Feature (grand).
- `::editorial` — Style typographique littéraire ou éditorial.
- `::excerpt` — Paragraphe d'extrait ou de résumé.
- `::card` — Encapsule l'élément suivant dans une carte.

### 2. Directives Inline

Directives courtes s'appliquant sur une seule ligne avec un contenu immédiat.

```markdown
::note Ceci est un rappel important pour plus tard.
```

**Disponible :**
- `::note` — Note en aside.
- `::alert` — Alerte générale.
- `::warning` — Alerte d'avertissement.
- `::error` — Alerte d'erreur.
- `::success` — Alerte de succès.
- `::muted` — Paragraphe de texte atténué.
- `::subtle` — Paragraphe de texte subtil.
- `::space small|medium|large|xlarge` — Espacement vertical proportionnel.
- `::download [libellé]` — Bouton de téléchargement pour la note.
- `::video [url]` — Lecteur vidéo adaptatif pour YouTube, Vimeo, ou vidéo native.

### 3. Blocs Complexes

Conteneurs multi-lignes délimités par une directive d'ouverture et une ligne `::end`. Idéal pour les mises en page complexes.

```markdown
::callout tip
Ceci est un conseil très utile qui peut s'étendre sur plusieurs lignes.
Vous pouvez utiliser du **Markdown** à l'intérieur.
::end
```

## Blocs Intégrés

### Callouts (Style Obsidian)

```markdown
::callout note
Callout standard avec style de note.
::end

::callout + tip
Callout pliable ouvert par défaut (+ indicateur).
::end

::callout - warning
Callout pliable fermé par défaut (- indicateur).
::end
```

**Types de Callouts supportés :**
- `note` (📝) — Notes générales
- `tip` (💡) — Conseils utiles
- `info` (ℹ️) — Informations
- `warning` (⚠️) — Avertissements
- `danger` (⚡) — Dangers / critiques
- `success` (✅) — Messages de succès
- `question` (❓) — Questions
- `quote` (💬) — Citations
- `abstract` (📋) — Résumés
- `bug` (🐛) — Rapports de bogues
- `example` (📄) — Exemples
- `failure` (❌) — Échecs
- `todo` (☑️) — Liste de tâches

### Blocs de mise en page (Grilles et colonnes)

Utilisez des séparateurs `---` sur une ligne vide pour diviser le contenu d'un bloc en plusieurs colonnes ou cellules.

#### Colonnes équitables (`::columns`)
```markdown
::columns 2
Contenu de la colonne de gauche.
---
Contenu de la colonne de droite.
::end
```

#### Grille de cartes (`::cards`)
```markdown
::cards
### Carte 1
Description de la première carte.
---
### Carte 2
Description de la deuxième carte.
---
### Carte 3
Description de la troisième carte.
::end
```

#### Grille générique (`::grid`)
```markdown
::grid
Premier élément de la grille.
---
Deuxième élément de la grille.
---
Troisième élément de la grille.
::end
```

#### Disposition asymétrique (`::split`)
```markdown
::split 8/4
Contenu principal (prend 8/12e de la largeur).
---
Barre latérale (prend 4/12e de la largeur).
::end
```

### Galerie d'images

```markdown
::gallery
https://images.unsplash.com/photo-1
---
https://images.unsplash.com/photo-2
::end
```

### Boutons cliquables

```markdown
::button primary
[Visiter le site](https://standard.garden)
::end
```

### Prévisualisation de Formulaire

```markdown
::form contact
Nom complet
Email
Votre message
::end
```

## Intégration Technique

- **Emplacement** : `packages/press/typography/syntax.js`
- **Étape** : `pre` (s'exécute avant l'analyse markdown)
- **Rendu Obsidian** : `apps/stnd-obsidian/src/features/syntax-preview/index.js`

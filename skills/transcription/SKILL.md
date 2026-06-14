---
name: transcription
description: Clean up and file Francis's voice recordings into the Obsidian vault. Use this when processing a transcription or a voice memo dropped at the vault root (often via v2md) — it reads the stated intent, cleans the text while keeping Francis's Québécois voice (see Diapason), and dispatches it to Logs/, Journal/, or a thematic note.
disable-model-invocation: false
tags: [kernel]
---
# Skill : Transcription

Workflow principal pour traiter les enregistrements vocaux de Francis. Les fichiers arrivent à la racine du vault (l'inbox), souvent produits via v2md. L'objectif est de les nettoyer, les classer et les dispatcher au bon endroit.

---

## Étape 1 — Lire l'intention déclarée

Francis essaie d'annoncer son intention au début de chaque enregistrement. Repère cette déclaration en premier. Elle prime sur tout le reste.

Exemples :
- *"Je veux logger ma journée…"* → `Logs/`
- *"Je veux raconter le souvenir de…"* → `Journal/`
- *"Je veux faire une note sur ma technique de tarp…"* → note thématique dans le dossier approprié
- *"J'ai une idée sur…"* → `Journal/` ou dossier thématique selon le sujet

Si l'intention n'est pas claire, **demander à Francis avant de dispatcher**.

---

## Étape 2 — Nettoyer le texte

- Retirer les tics oraux (*"euh"*, *"genre"*, *"fait que là"* excessifs) sans dénaturer la voix
- Garder les hésitations fertiles — si Francis cherche ses mots sur quelque chose d'important, cette fragilité a de la valeur
- Garder le registre québécois (*"patente"*, *"maudit"*, *"gang"*, *"tanné"*)
- Bannir le jargon IA (*"incontournable"*, *"au cœur de"*, *"révolutionnaire"*)
- Consulter `Kernel/ia/Diapason.md` pour le ton exact

---

## Étape 3 — Dispatcher

### `Logs/YYMMDD.md` — Le présent
Contenu ancré dans un moment spécifique ou une routine.
- Anecdote du jour, état d'âme, météo intérieure
- Micro-moments avec les enfants
- Progression d'un projet en cours
- *Workflow :* Ajouter au fichier du jour correspondant (séparé par `---`). Créer le fichier s'il n'existe pas.

### `Journal/[titre].md` — L'intemporel
Contenu qui existe indépendamment d'une date.
- Souvenir fondateur (*"ma première job"*, *"le voyage au Kenya"*, *"mes copines"*)
- Valeur ou philosophie de vie
- Lettre aux enfants, passage de vie, réflexion sur l'identité
- *Workflow :* Créer une nouvelle note atomique avec un titre descriptif et chaleureux.

### Note thématique — Le savoir pratique
Contenu technique, pratique ou de référence personnelle.
- Technique de camping (tarp, feu, navigation), gadgets, outils, recettes
- Savoir-faire de n'importe quel domaine
- *Workflow :* Créer dans le dossier thématique existant (ex: `Camping/`), ou à la racine si aucun dossier évident.

### Cas hybride
Si une transcription commence comme un log mais dérive vers une réflexion profonde :
- Garder le contexte du jour dans `Logs/`
- Extraire la sagesse dans `Journal/` et lier les deux notes

---

## Étape 4 — Frontmatter

```yaml
---
title: [titre descriptif, chaleureux]
aliases: []
created: YYYY-MM-DD HH:mm
modified: YYYY-MM-DD HH:mm
cssclasses: []
maturity: seed
publish: false
tags:
  - [nature] (log | réflexion | repère | héritage | concept | ressource)
  - [domaine] (famille | expérience | maker | mouvement | code | système...)
type: note
visibility: private
---
```

**Maturity par défaut :**
- `seed` — pensée partielle, note incomplète, première ébauche → **défaut pour toute nouvelle note issue d'une transcription**
- `sprout` — idée développée mais pas finale
- `tree` — note mature et complète → **ne jamais assigner sans confirmation de Francis**

**Pour les notes `#héritage` :** utiliser le tutoiement direct (Adrien et Lucie). Voir `Kernel/ia/Diapason.md`.

---

## Étape 5 — Nettoyage de l'inbox

Une fois la note créée et bien placée, déplacer le fichier source dans `.trash/`.

---

## Références
- `Kernel/ia/MÈRE.md` — architecture globale du vault
- `Kernel/ia/Diapason.md` — ton et voix de Francis

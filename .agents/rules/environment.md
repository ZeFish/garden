---
trigger: always_on
---

# Machine Environment

This file documents the tools, runtimes, and CLI commands available on this machine. It is auto-loaded by agent frameworks on every session.

## 🚀 Runtimes & Core Tools (Homebrew)

Les exécutables suivants sont verrouillés sur les versions Homebrew (configurés via alias dans `config.fish`) :

- **Node.js** : `v25.6.1` (Commandes : `node`, `npm`, `npx`)
- **Package Manager** : `pnpm` `v10.28.1` (Chemin forcé : `/opt/homebrew/bin/pnpm`)
- **Python** : `v3.14.2` (Commandes : `python` et `python3` pointent vers Homebrew)

## 📝 Editors & Note Taking

- **Editeur principal** : **Zed**. L'agent doit savoir que c'est l'environnement privilégié.
- **`szed`** : Fonction Fish pour éditer des fichiers système avec les droits `sudo` via Zed (`szed /etc/hosts`).
- **`obsidian`** : Commande personnalisée pour manipuler et ajouter des notes dans le "Digital Garden". Indispensable pour la gestion de la connaissance.

## 🎨 Visual Aliases & Navigation

Le shell `fish` est configuré avec les alias suivants pour une meilleure visibilité :

- **`ll`** : `eza -l --icons --git -a` (Liste détaillée avec icônes et état Git)
- **`ls`** : `eza --icons` (Liste simple avec icônes)
- **`lt`** : `eza --tree --level=2` (Vue en arborescence)
- **`cat`** : `bat` (Lecture avec coloration syntaxique)
- **`z` / `zi`** : `zoxide` (Saut intelligent entre les répertoires)
- **`p`** : Alias pour `pnpm`
- **`y`** : `yazi` (Explorateur de fichiers terminal ultra-rapide)

## 🔍 Modern CLI Utilities (Preferred)

Utiliser ces outils au lieu de leurs équivalents POSIX classiques :

### Exploration & Recherche

- **`fd`** : Recherche de fichiers (remplace `find`).
- **`rg`** (ripgrep) : Recherche de contenu (beaucoup plus rapide que `grep`).
- **`fzf`** : Fuzzy finder pour les sélections interactives.
- **`yazi`** : Gestionnaire de fichiers terminal moderne.

### Git & Développement

- **`lazygit`** : Interface TUI pour Git (à privilégier pour les commits complexes et le debug d'historique).
- **`gh`** : GitHub CLI pour gérer les PR, issues et dépôts.
- **`shellcheck`** : Analyseur statique pour garantir la qualité des scripts shell.
- **`tldr`** : Aide simplifiée pour les commandes (plus rapide que `man`).

### Monitoring & Réseau

- **`jq`** : Manipulation et formatage de fichiers JSON.
- **`httpie`** (`http`) : Client HTTP moderne et coloré (remplace `curl` pour les tests API).
- **`btm`** (bottom) : Monitoring système (CPU, RAM, Processus).

## 🛠️ Autres outils disponibles (Brew)

- **Images/Vidéo** : `ffmpeg`, `imagemagick`, `libheif`.
- **Extraction de texte** : `tesseract` (OCR).
- **Développement** : `rustup` (Rust), `cmake`, `platformio`, `cocoapods`.
- **Sécurité** : `1password-cli`.

## 🗒️ Obsidian CLI

The official Obsidian CLI (`obsidian`) is enabled via Settings → General → Command line interface. Symlinked at `/usr/local/bin/obsidian` → `obsidian-cli` binary inside the app bundle. Requires Obsidian to be running. **Do not use the fish alias** — `/usr/local/bin` is already on PATH.

Useful commands for vault automation:

- `obsidian tags counts` — list all tags with their frequency across the vault
- `obsidian search query="..."` — full-text search the vault
- `obsidian daily` — open today's daily note
- `obsidian daily:append content="..."` — append content to today's daily note
- `obsidian files sort=modified limit=N` — list recently modified files
- `obsidian unresolved` — list all unresolved links
- `obsidian eval "..."` — execute JavaScript in the Obsidian context
- `obsidian help` — show all available commands

Docs: https://obsidian.md/help/cli

---
title: "@stnd/fonts"
status: active
maturity: tree
type: package
tags:
  - package
  - stnd
---

# @stnd/fonts

Ce package contient l'ensemble des typographies utilisées dans le design system **Utopie** (le framework Astro) ainsi que dans le **Vault Obsidian**. 

Toutes les polices suivent un standard strict : le **Standard Artisan**. Fini les scripts d'automatisation aveugles qui cassaient les polices variables ou statiques, tout est structuré avec soin et précision.

---

## 🛠 Le Standard "Artisan"

Chaque famille de police possède son propre dossier, nommé en **kebab-case** (ex: `atkinson-hyperlegible-mono`). 
Voici la structure exacte qu'une police valide doit respecter :

```text
packages/fonts/nom-de-la-police/
├── fonts/
│   ├── nom-de-la-police-regular.woff2
│   └── nom-de-la-police-italic.woff2
├── nom-de-la-police.css
├── nom-de-la-police.md
└── index.module.js
```

### 1. Le dossier `fonts/` (Les binaires)
- Ne contient **QUE** les fichiers utiles.
- Format préféré : `.woff2` (le plus léger et moderne). Pour les cas particuliers, `.otf` est accepté.
- **Aucun doublon** (supprimer les vieux `.ttf`, `.zip`, ou les fichiers `.woff` redondants si le `.woff2` existe).
- Les noms de fichiers doivent être propres, sans identifiants numériques bizarres ou symboles générés (ex: pas de `FontUI[MODE,wght].woff2`).

### 2. Le fichier `.css` (Framework Astro)
- Nommé **exactement** comme le dossier (ex: `nom-de-la-police.css`).
- Doit commencer par un commentaire descriptif clair :
  ```css
  /* 
   * Nom de la Police
   * Description : Typographie sans-serif géométrique...
   * Pourquoi : Idéale pour les titres modernes et le thème X.
   * Range : 100-900 (Variable) ou Regular (400)
   */
  ```
- Les `@font-face` doivent avoir un `font-family` **propre** (ex: `"Inter"` et non `"Inter Variable"`).
- Les `font-weight` doivent être numériques. Ne jamais utiliser `normal` ou `bold`.
  - **Police Statique** : Déclarer chaque poids individuellement (`400`, `500`, `700`, `900`, etc.).
  - **Police Variable** : Spécifier la plage exacte, ex: `100 900`.

### 3. Le fichier `.md` (Vault Obsidian)
- Nommé **exactement** comme le dossier (ex: `nom-de-la-police.md`).
- Contient le YAML Frontmatter standard d'une police.
- Reprend la description en en-tête.
- Contient un bloc ` ```css ` avec les déclarations `@font-face` où les chemins relatifs sont remplacés par des **Data URI en base64**.
- *C'est ce fichier qui est synchronisé vers `vault/Atelier/Kernel/Fonts`.*

### 4. Le fichier `index.module.js` (Plugin System)
- Expose la police pour le loader de thèmes du framework.
- Le chemin du style doit pointer vers le CSS en kebab-case.
  ```javascript
  export default {
    id: "font-nom-de-la-police",
    name: "Stnd :: Font :: Nom De La Police",
    description: "Registers Nom De La Police font family.",
    meta: { type: "font", label: "Nom De La Police" },
    styles: ["./nom-de-la-police.css"],
  };
  ```

---

## 📝 Procédure : Ajouter une nouvelle police

Pour ajouter une police proprement en suivant le standard "Artisan", suivez ces étapes :

### Étape 1 : Préparation des fichiers
1. Créez un dossier `packages/fonts/nom-de-la-police` (en kebab-case).
2. Créez un sous-dossier `fonts/` à l'intérieur.
3. Déposez-y vos fichiers `.woff2`. **Nettoyez leurs noms** (enlevez les chiffres aléatoires ou caractères spéciaux).

### Étape 2 : Le fichier CSS
Créez le fichier `nom-de-la-police.css` et écrivez les déclarations `@font-face`. 
> ⚠️ **ATTENTION : Variable vs Statique**
> Si la police est **statique**, déclarez chaque fichier avec son poids exact (ex: `font-weight: 700;` pour le gras).
> Si la police est **variable**, déclarez la plage (ex: `font-weight: 100 900;`).

### Étape 3 : Le module JS
Créez `index.module.js` en copiant le modèle ci-dessus et en adaptant les IDs et labels.

### Étape 4 : Génération de la note Obsidian (Base64)
Créez un script temporaire `generate_md.cjs` dans le dossier de la police pour transformer le CSS en base64 :

```javascript
const fs = require('fs');
const path = require('path');

const cssContent = fs.readFileSync('packages/fonts/nom-de-la-police/nom-de-la-police.css', 'utf8');
const regex = /url\("\\.\\/fonts\\/(.*?)"\\)/g;
let newCss = cssContent;
let match;

while ((match = regex.exec(cssContent)) !== null) {
  const filename = match[1];
  const filePath = path.join('packages/fonts/nom-de-la-police/fonts', filename);
  const base64 = fs.readFileSync(filePath).toString('base64');
  const dataUrl = \`data:font/woff2;base64,\${base64}\`;
  newCss = newCss.replace(match[0], \`url("\${dataUrl}")\`);
}

const mdHeader = \`---
aliases: []
created: 2026-06-09 16:33
modified: 2026-06-09 16:33
cssclasses: []
publish: false
snippet: true
tags:
  - design
type: font
visibility: private
---

# Nom De La Police

**Description** : Description courte.
**Pourquoi l'utiliser** : Pourquoi on l'utilise.

\\\`\\\`\\\`css
\`;

fs.writeFileSync('packages/fonts/nom-de-la-police/nom-de-la-police.md', mdHeader + newCss + '\\n\\\`\\\`\\\`\\n');
```
Exécutez-le (`node packages/fonts/nom-de-la-police/generate_md.cjs`) puis supprimez-le.

---

## 🔄 Synchroniser avec le Vault Obsidian

Une fois la note `.md` générée avec succès dans `packages/fonts/`, il faut l'envoyer dans Obsidian.

**Commande rapide pour copier une police :**
\`\`\`bash
cp packages/fonts/nom-de-la-police/nom-de-la-police.md vault/Atelier/Kernel/Fonts/
\`\`\`

**Commande pour tout synchroniser (si vous avez mis à jour plusieurs polices) :**
\`\`\`bash
# Depuis la racine du projet Utopie
find packages/fonts -mindepth 2 -maxdepth 2 -name "*.md" -exec cp {} vault/Atelier/Kernel/Fonts/ \\;
\`\`\`

## 🔄 Registering the Font in the Web Ecosystem

To make the font package available to themes and the Astro application, you **must** add it to the `dependencies` list of the central fonts module in [packages/modules/fonts/index.module.js](file:///Users/francisfontaine/Documents/GitHub/utopie/packages/modules/fonts/index.module.js):

```javascript
  dependencies: [
    ...
    "@stnd/fonts/nom-de-la-police",
  ]
```

---


## ⚠️ Configuration des thèmes Obsidian (Le piège des polices statiques vs variables)

Quand vous utilisez une police dans un thème Obsidian (dans `vault/Atelier/Kernel/Themes/mon-theme.md`), assurez-vous de bien la configurer :

**Pour une police STATIQUE (ex: Forrest, Avant Garde Pro) :**
- Utilisez des poids spécifiques (ex: `400` pour normal, `700` pour bold). *N'utilisez pas `500` si vous voulez un vrai gras.*
- **Videz** les attributs de variation.
```css
    --font-weight: 400;
    --bold-weight: 700;
    --font-variation: "";
    --font-header-variation: "";
```

**Pour une police VARIABLE (ex: Inter, MonoLisa) :**
- Vous pouvez utiliser la propriété de variation `wght` pour des ajustements très fins (ex: `425`).
```css
    --font-variation: "wght" 400;
    --font-header-variation: "wght" 700;
```

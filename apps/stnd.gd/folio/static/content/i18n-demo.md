---
title: "Multilingual Typography Demo"
lang: fr
visibility: public
---

# La Beauté de la Typographie Française

Cette note démontre comment **Standard Garden** gère différentes langues au niveau du contenu.

## Guillemets Français

Notez l'utilisation des guillemets français : « Ces guillemets sont automatiquement rendus avec des espaces insécables. »

Et voici une citation imbriquée : « Il a dit : "C'est magnifique !" »

## Ponctuation et Espacement

En français, nous utilisons des espaces avant les signes de ponctuation doubles :

- Question ? Oui !
- Exclamation ! Naturellement.
- Deux points : comme cela.

## Nombres et Dates

Les nombres sont formatés selon les conventions françaises :

- Un millier : 1 000
- Décimales : 3,14159
- Grand nombre : 1 234 567,89

## L'Ellipse…

Les trois points sont automatiquement convertis en ellipse typographique : « Et puis… la magie opère. »

---

## English Section (Same Note, Different Language)

When you switch the interface language using `::lang-en`, the menus and buttons change to English, but this note's typography remains French because of the `lang: fr` frontmatter.

This demonstrates the **critical separation** between:

1. **Interface Language** (UI): The language of menus, buttons, commands
2. **Content Language**: The language of the note itself (affects typography)

## How to Test

1. Open the command palette (click the logo or press the keyboard shortcut)
2. Type `::lang-fr` to switch interface to French
3. Type `::lang-en` to switch interface to English
4. Notice how the note's typography (quotes, spacing) stays French

## Try Other Languages

Standard Garden supports 5 languages:

- `::lang-en` - English
- `::lang-fr` - Français
- `::lang-de` - Deutsch
- `::lang-it` - Italiano
- `::lang-es` - Español

Each language has proper typography rules for quotes, spacing, and punctuation.

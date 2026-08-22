---
name: vie-de-famille
description: Maintient le projet vault Obsidian "Vie de famille" de Francis — recettes, activités/événements (avec dates typées pour un filtrage automatique), et infos familiales (charge mentale, enfants). Utiliser quand Francis demande d'ajouter/chercher une recette, une activité ou un événement familial, ou de mettre à jour des infos sur les enfants/la famille (tailles, allergies, contacts, logistique de garde).
---

# Vie de famille

Maintient `Famille/` dans le vault Atelier (`/Users/francisfontaine/Documents/Atelier`) — le système opérationnel de charge mentale parentale de Francis (repas, activités, infos enfants), délibérément séparé du volet légal de `Projets/Séparation/`.

**Lire `Famille/Contexte IA.md` en premier**, à chaque utilisation — il contient l'état à jour du projet, l'âge des enfants, et les pièges déjà rencontrés. Le tenir à jour après toute modification significative.

## Principes communs (les trois volets)

- **Jamais fabriquer un fait réel** — allergies, tailles, contacts, dates d'événements, prix. Si une info manque, laisser vide ou demander à Francis plutôt que d'inventer une valeur plausible.
- **Dédupliquer avant de créer** — lister ce qui existe déjà dans le dossier concerné avant d'ajouter une note. Trouvaille déjà présente → mettre à jour la note existante, ne pas en créer une deuxième.
- **Tout reste à plat** — pas de sous-dossiers dans `Recettes/` ni `Activités/` (Francis l'a explicitement refusé le 2026-08-12).
- **Mode interactif pour les infos personnelles** — questions courtes et ciblées, une section à la fois, pas un formulaire d'un coup. La recherche web (activités, idées de recettes) n'a pas besoin de ce mode, seulement les infos que Francis doit fournir lui-même.

---

## 1. Recettes

Dossier : `Famille/Recettes/`. Simplicité assumée — pas de recettes fancy, juste de quoi remplir les semaines sans y penser.

**Frontmatter** :
```yaml
---
title: <nom>
aliases: []
created: <YYYY-MM-DD>
modified: <YYYY-MM-DD>
tags: [ressource, famille/repas]
type: recette
rapide: true|false
enfants: true|false
duree_min: <int>
portions: <int>
allergenes: [...]
publish: false
visibility: private
---
```
Corps : `## Ingrédients`, `## Étapes`, `## Notes`.

Ajouter une recette : soit Francis la décrit directement (cas le plus courant — capturer telle quelle), soit il demande des idées → chercher sur le web des recettes simples/rapides adaptées aux critères donnés, avec source si pertinent.

Pas de piège de typage connu ici — `rapide`/`enfants`/`duree_min` filtrent correctement sans étape d'enregistrement de type supplémentaire (vérifié le 2026-08-12).

---

## 2. Activités & événements

Dossier : `Famille/Activités/`. Le README de ce dossier contient les vues Base — ne jamais les modifier sans demande explicite.

**Activité statique** (parc, catégorie qui ne périme pas) :
```yaml
---
title: <nom>
tags: [ressource, famille/activité]
type: activité
nature: statique
age_min: <int>
duree_min: <int>
lieu: intérieur|extérieur
meteo: [...]
cout: gratuit|faible|moyen
---
```

**Événement daté** (festival, animation à durée limitée) :
```yaml
---
title: <nom>
tags: [ressource, famille/activité]
type: activité
date_debut: <YYYY-MM-DD>
date_fin: <YYYY-MM-DD>
age_min: <int>
lieu: intérieur|extérieur
cout: gratuit|faible|moyen
source: <URL>
---
```

Bons points de départ pour chercher des trouvailles (secteur Limoilou/Québec — pas une liste exhaustive) :
- Québec animée — `animee.ville.quebec.qc.ca`
- Monlimoilou — `monlimoilou.com/activites-evenements/`
- Alentours — `alentours.ca/ville-quebec/activites-familiales`

**Étape critique pour un événement daté** — après avoir écrit la note, enregistrer le type des propriétés date, sinon la vue « Événements actifs maintenant » reste silencieusement vide (aucune erreur) :
```bash
obsidian property:set name=date_debut value=<YYYY-MM-DD> type=date path="Famille/Activités/<fichier>.md"
```
```bash
obsidian property:set name=date_fin value=<YYYY-MM-DD> type=date path="Famille/Activités/<fichier>.md"
```
**Un seul appel `obsidian` par commande Bash** — en chaîner plusieurs dans le même appel peut faire hanger le second (verrou IPC avec l'app). Une fois enregistré une première fois pour `date_debut`/`date_fin`, ça vaut pour tout le vault — vérifier avec `grep "date_" ~/Documents/Atelier/.obsidian/types.json` en cas de doute.

---

## 3. Infos familiales

Deux niveaux, ne pas les mélanger :

- **Par enfant** → `Famille/Lucie.md` et `Adrien.md` (à la racine du projet, une note par enfant). Contient : âge, taille vêtements, garde-robe minimaliste, allergies/intolérances, et au fil du temps : activités préférées, liste de souhaits. Toute info spécifique à UN enfant va ici, pas dans le README.
- **Partagé** → `Famille/README.md`, sections **« Charge mentale »** (par catégorie : santé, école, vêtements, activités, moments spéciaux, logistique de garde, alimentation) et **« Enfants — infos utiles »** (qui ne fait que pointer vers les deux notes ci-dessus + les contacts partagés : médecin, dentiste, garderie).

- Éditer les notes directement, section par section — pas de nouveau fichier pour chaque petit ajout.
- Cocher les cases (`- [x]`) au fur et à mesure que l'info est confirmée.
- Info manquante et Francis ne l'a pas sous la main → laisser le champ vide avec une note du genre « à trouver », éventuellement ajouter un item concret à **Prochaine slice** plutôt que de bloquer.
- Ne jamais copier de contenu légal/financier depuis `Projets/Séparation/` ici — un lien suffit.

## Après toute modification

Mettre à jour `Contexte IA.md` (section « État actuel ») si le changement est significatif, pour que la prochaine session reparte du bon point plutôt que de redécouvrir l'état du projet.

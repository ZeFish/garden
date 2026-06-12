# Utopie — le monorepo du projet Standard

> Transparence : ce fichier est l'instruction permanente donnée à l'IA.
> Francis peut (et doit pouvoir) le lire à tout moment.

## Première chose à faire sur toute tâche Standard

Lire **`vault/Atelier/Standard/IA — Onboarding.md`** — le « tu es ici » complet
(qui est Francis, la carte du projet, l'état courant, les prochaines étapes).
Puis selon la tâche : `apps/stnd.gd/STATE.md` (code) ou le MOC
`vault/Atelier/Standard/Standard-Garden/Standard-Garden.md` (projet).

## La carte minimale

- ***Le Studio (utopie.studio) définit un Standard (stnd.build) ; le Garden
  (standard.garden) est le premier jardin qui le respecte.***
- `apps/stnd.gd` = le SaaS · `packages/` = le framework `@stnd` ·
  `apps/stnd-obsidian` = le plugin · `vault/Atelier` = **symlink vers le vault
  Obsidian personnel de Francis** (contient son journal privé — prudence).
- La doc est servie DEPUIS le vault : `Kernel/Guide/` → standard.garden/docs,
  `Kernel/Manual/` → stnd.build/manual. Éditer la note = publier (au prochain
  deploy ; le contenu est embarqué au build via `import.meta.glob`).

## Règles de travail

- **Français** avec Francis ; code et doc publiée en anglais.
- **Ne documenter que ce qui existe** — vérifier chaque affirmation dans le code.
- **Stopper les spirales de naming** (mandat explicite) : un seul produit
  (Garden) ; les `::` nomment des chapitres, jamais des produits (décision #11).
- Toute idée se teste contre les 4 invariants : beauty is default · friction is
  the enemy · le fichier t'appartient · soutenable par architecture.
- Fin de session significative : `pnpm journal "résumé"` (écrit dans les daily
  notes du vault) et tenir à jour `STATE.md` + la note IA — Onboarding.
- Jamais de secrets dans `wrangler.toml` (tracké) : `.dev.vars` en local,
  `wrangler secret put` en prod. Voir `apps/stnd.gd/docs/secret-rotation.md`.
- Builds de vérification : `node build.js` (plugin) · `pnpm run build` (stnd.gd,
  inclut dependency-cruiser) · le worker compost vit dans
  `apps/stnd.gd/workers/compost/`.

# 🍄 Hyphe : L'Intelligence Connectée du Jardin

> **« Hyphe »** (n.f., du grec *huphē* : tissu, toile)
> Les hyphes sont les filaments microscopiques qui constituent le mycélium. Ils se ramifient, se connectent et échangent des informations pour relier les plantes et les arbres entre eux. 

Dans **Standard Garden**, **Hyphe** est le nom de l'agent d'IA sémantique chargé de tisser des liens entre vos notes et de répondre intelligemment à vos questions à partir du contenu de votre second cerveau.

---

## 🔮 Métaphore Organique
Tout comme le mycélium relie les arbres d'une forêt pour former le *Wood Wide Web*, **Hyphe** parcourt la structure sémantique de vos notes. Elle n'est pas un modèle d'IA générique déconnecté de vous : elle parle la langue de vos propres écrits et fait émerger les connexions souterraines entre vos pensées.

---

## 🛠️ Architecture Technique (RAG)

Hyphe fonctionne sur le principe de la génération augmentée par récupération (**RAG** - *Retrieval-Augmented Generation*), orchestrée de bout en bout sur l'infrastructure **Cloudflare** :

```mermaid
graph TD
    User[Question de l'utilisateur] --> Vectorize[Embedding & Recherche Sémantique Vectorize]
    Vectorize --> SQL[Isolation SQL par Utilisateur & Visibilité]
    SQL --> D1[(Base de données D1)]
    D1 --> Context[Notes sélectionnées / Contexte]
    Context --> LLM[Inférence LLM - Llama 3.1 8B Instruct Fast]
    LLM --> Response[Réponse finale en français]
```

1. **Embedding** : La question est convertie en vecteur sémantique via `@cf/baai/bge-base-en-v1.5`.
2. **Recherche Vectorielle** : L'index `Vectorize` trouve les 15 extraits de notes les plus proches sémantiquement.
3. **Sécurité et Isolation** : La base de données SQLite (D1) filtre les notes correspondantes de façon stricte.
4. **Inférence** : Le modèle `@cf/meta/llama-3.1-8b-instruct-fast` synthétise le contexte pour rédiger une réponse structurée en français.

---

## 🔒 Sécurité et Protection de la Vie Privée

La sécurité de vos notes est au cœur de la conception de **Hyphe** :

* **Authentification obligatoire** : Seul le propriétaire légitime du jardin peut interroger l'IA (vérification de la clé API pour l'extension Obsidian, ou de la session de navigation active pour le Launcher web).
* **Exclusion stricte des notes privées** : Toutes les notes avec le statut `visibility: private` sont **strictement filtrées et exclues** du processus de recherche de l'IA. Même si vous utilisez votre ordinateur ou présentez votre jardin en public, Hyphe ne révélera jamais le contenu de vos notes privées. Seules les notes `public` et `unlisted` (non répertoirées) alimentent ses réponses.
* **Aucun compost** : Les notes envoyées au compost (`composted = 1`) sont définitivement ignorées.

---

## 🖱️ Points d'Intégration du Système

Hyphe est accessible à deux endroits stratégiques dans votre flux de travail :

### 1. Dans le Launcher Web de standard.garden
* Raccourci : `Cmd + K`
* Saisissez simplement votre question dans la barre de recherche. Si le Launcher détecte une question, il propose automatiquement l'option **« Ask Hyphe »** (icône `ph:sparkle`).
* Appuyez sur `Entrée` pour ouvrir la vue interactive `::ask` (propulsée par [AskView.svelte](file:///Users/francisfontaine/Documents/GitHub/utopie/apps/stnd.gd/modules/launcher/views/AskView.svelte)).

### 2. Dans l'Extension Obsidian (obsidian-standard-garden)
* Raccourci : Palette de commandes Obsidian (`Cmd + P`) $\rightarrow$ **« Ask Hyphe »**.
* Ouvre une modal soignée dans Obsidian qui interroge à distance Hyphe via l'API sécurisée.
* **Important** : Hyphe s'exécute en ligne sur `standard.garden` et effectue sa recherche sémantique uniquement sur les notes que vous avez publiées (`publish: true`). Vos brouillons locaux et vos notes non publiées dans votre coffre Obsidian restent strictement privés et ne sont jamais consultés ni envoyés au cloud.

<script>
  import { onMount } from "svelte";
  import Icon from "@stnd/icon/Icon.svelte";

  let query = $state("");
  let answer = $state("");
  let isLoading = $state(false);
  let showAiPrompt = $derived(query.trim().length > 3);

  // Filtrer les cartes du flux de notes (DOM direct) au fur et à mesure de la saisie
  // [Comportement unifié de recherche classique et sémantique - à la demande de l'utilisateur]
  $effect(() => {
    const textQuery = query.toLowerCase().trim();
    const notesFeed = document.getElementById("notes-feed");
    const emptySearch = document.getElementById("empty-search");
    
    if (!notesFeed) return;
    
    const cards = notesFeed.querySelectorAll(".note-card");
    let visibleCount = 0;

    cards.forEach((card) => {
      const text = card.textContent?.toLowerCase() || "";
      const matches = text.includes(textQuery);
      card.style.display = matches ? "" : "none";
      if (matches) visibleCount++;
    });

    if (emptySearch) {
      emptySearch.style.display = (visibleCount === 0 && textQuery) ? "block" : "none";
    }
  });

  async function askHyphe() {
    if (!query.trim() || isLoading) return;

    isLoading = true;
    answer = "Hyphe consulte le réseau du mycélium et formule une réponse...";

    try {
      const response = await fetch("/api/ai/ask", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ question: query }),
      });

      if (!response.ok) {
        throw new Error(`Erreur réseau (${response.status})`);
      }

      const data = await response.json();
      answer = data.answer || "Aucune réponse trouvée dans les notes publiques.";
    } catch (err) {
      answer = `Désolé, Hyphe n'a pas pu se connecter au réseau sémantique : ${err.message}`;
    } finally {
      isLoading = false;
    }
  }

  function handleKeydown(e) {
    if (e.key === "Enter" && showAiPrompt) {
      askHyphe();
    }
  }
</script>

<div class="mycelium-hyphe-container my-2 rhythm">
  <div class="search-input-wrapper flex gap-half items-center p-half border radius bg-surface-lowest">
    <Icon icon="ph:sparkles" class="accent-color text-lg flex-shrink-0" />
    <input
      type="text"
      id="filter-input"
      bind:value={query}
      onkeydown={handleKeydown}
      placeholder="Rechercher par mot-clé ou poser une question à Hyphe..."
      class="search-input small flex-1 border-none bg-transparent"
    />
    {#if query}
      <button 
        class="clear-btn ghost icon small" 
        onclick={() => { query = ""; answer = ""; }}
        title="Effacer la recherche"
      >
        <Icon icon="close" />
      </button>
    {/if}
  </div>

  <!-- Suggestion de question sémantique -->
  {#if showAiPrompt && !isLoading && !answer}
    <div class="ai-prompt-callout p-half radius border bg-surface-lowest flex items-center justify-between">
      <span class="small muted">Vous posez une question ?</span>
      <button class="btn primary small flex items-center gap-quarter" onclick={askHyphe}>
        <Icon icon="ph:brain" />
        Demander à Hyphe
      </button>
    </div>
  {/if}

  <!-- Bulle de réponse de Hyphe -->
  {#if answer}
    <div class="hyphe-response-card border radius p-1 bg-surface-lowest rhythm-compact" class:loading={isLoading}>
      <header class="flex items-center gap-half border-b pb-quarter mb-half">
        <Icon icon="ph:sparkles" class="accent-color" />
        <span class="small bold uppercase tracking-wider">Hyphe (Réponse Sémantique Publique)</span>
      </header>
      <p class="answer-text small">{answer}</p>
    </div>
  {/if}
</div>

<style>
  .mycelium-hyphe-container {
    width: 100%;
    max-width: 650px;
    margin: 0 auto;
  }

  .search-input-wrapper {
    border: 1px solid var(--color-border);
    box-shadow: var(--shadow-raised);
    transition: border-color var(--transition-fast);
  }

  .search-input-wrapper:focus-within {
    border-color: var(--color-accent);
  }

  .search-input {
    outline: none;
    color: var(--color-foreground);
  }

  .search-input::placeholder {
    color: var(--color-muted);
  }

  .accent-color {
    color: var(--color-accent);
  }

  .ai-prompt-callout {
    border-color: var(--color-border);
    animation: fadeIn var(--transition-fast) ease-out;
  }

  .hyphe-response-card {
    border-color: var(--color-border);
    animation: slideUp var(--transition-fast) ease-out;
    line-height: 1.6;
  }

  .hyphe-response-card.loading {
    opacity: 0.7;
    animation: pulse 1.5s infinite ease-in-out;
  }

  .answer-text {
    white-space: pre-wrap;
    color: var(--color-foreground);
  }

  @keyframes fadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  @keyframes slideUp {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: translateY(0); }
  }

  @keyframes pulse {
    0% { opacity: 0.6; }
    50% { opacity: 1; }
    100% { opacity: 0.6; }
  }
</style>

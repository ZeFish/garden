<script>
  import Icon from "@stnd/icon/Icon.svelte";
  import { formatHypheResponse } from "@modules/core/client/markdown.js";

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
      emptySearch.style.display =
        visibleCount === 0 && textQuery ? "block" : "none";
    }
  });

  async function askHyphe() {
    if (!query.trim() || isLoading) return;

    isLoading = true;
    answer = "Hyphe is consulting the mycelium network…";

    try {
      const response = await fetch("/api/ai/ask", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ question: query }),
      });

      if (!response.ok) {
        throw new Error(`Network error (${response.status})`);
      }

      const data = await response.json();
      answer =
        data.answer || "No response found in public notes.";
    } catch (err) {
      answer = `Hyphe could not reach the semantic network: ${err.message}`;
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

<div class="hyphe my-2">
  <div class="hyphe-fieldwrap">
    <div class="hyphe-field">
      <input
        type="text"
        id="filter-input"
        bind:value={query}
        onkeydown={handleKeydown}
        placeholder="Search, or ask Hyphe a question…"
      />
      {#if query}
        <button
          class="hyphe-clear"
          onclick={() => {
            query = "";
            answer = "";
          }}
          title="Clear search"
          aria-label="Clear search"
        >
          <Icon icon="close" />
        </button>
      {/if}
    </div>

    <!-- Les racines : le réseau sous la surface -->
    <div class="roots" aria-hidden="true">
      <svg viewBox="0 0 400 60" preserveAspectRatio="xMidYMin meet">
        <path pathLength="1" d="M200,0 C198,14 205,24 200,36 C196,46 203,52 199,58" />
        <path pathLength="1" d="M201,20 Q212,28 218,40" />
        <path pathLength="1" d="M160,0 Q155,14 162,26 Q167,36 158,48" />
        <path pathLength="1" d="M161,24 Q150,32 146,42" />
        <path pathLength="1" d="M240,0 Q246,12 240,24 Q235,36 243,50" />
        <path pathLength="1" d="M241,28 Q252,34 256,44" />
        <path pathLength="1" d="M120,0 Q113,10 118,22 Q123,32 114,42" />
        <path pathLength="1" d="M280,0 Q288,10 282,24 Q277,34 284,42" />
        <path pathLength="1" d="M80,0 Q75,8 82,18 Q86,26 79,34" />
        <path pathLength="1" d="M320,0 Q326,8 319,20 Q314,28 322,36" />
        <path pathLength="1" d="M42,0 Q39,8 45,16" />
        <path pathLength="1" d="M358,0 Q362,8 355,16" />
      </svg>
    </div>
  </div>

  <!-- Prompt suggestions when idle -->
  {#if !query && !answer}
    <div class="hyphe-suggestions">
      <span class="muted">Try asking:</span>
      <button
        type="button"
        class="suggestion-chip"
        onclick={() => {
          query = "What is a digital garden?";
          askHyphe();
        }}
      >
        “What is a digital garden?”
      </button>
      <span class="muted">&middot;</span>
      <button
        type="button"
        class="suggestion-chip"
        onclick={() => {
          query = "Slow web philosophy";
          askHyphe();
        }}
      >
        “Slow web philosophy”
      </button>
    </div>
  {/if}

  <!-- Suggestion de question sémantique -->
  {#if showAiPrompt && !isLoading && !answer}
    <div class="hyphe-callout py">
      <span>Asking a question?</span>
      <button class="hyphe-ask" onclick={askHyphe}>
        <Icon icon="ph:sparkle" />
        Ask Hyphe
      </button>
    </div>
  {/if}

  <!-- Réponse de Hyphe — la voix du réseau -->
  {#if answer}
    <div class="hyphe-answer p m" class:is-loading={isLoading}>
      <header class="pb-half">
        <Icon icon="ph:sparkle" />
        <span>Hyphe</span>
      </header>
      <div class="hyphe-answer-body">{@html formatHypheResponse(answer)}</div>
    </div>
  {/if}
</div>

<style>
  .hyphe {
    position: relative;
    width: 100%;
    max-width: 650px;
    margin-inline: auto;
  }

  .hyphe-fieldwrap {
    position: relative;
    /* Réserve le sol où descendent les racines */
    margin-bottom: 52px;
  }

  /* Le pill — la surface du jardin */
  .hyphe-field {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 0.6em;
    padding: 0.6em 1.4em;
    background: var(--color-background, var(--color-surface));
    border: 1px solid
      color-mix(
        in oklab,
        var(--color-green, var(--color-accent)),
        transparent 55%
      );
    border-radius: 999px;
    /* Au repos : une lueur lointaine, à peine là */
    box-shadow:
      0 8px 50px
        color-mix(
          in oklab,
          var(--color-green, var(--color-accent)),
          transparent 91%
        ),
      0 22px 120px
        color-mix(
          in oklab,
          var(--color-green, var(--color-accent)),
          transparent 93%
        );
    transition:
      border-color var(--transition-fast, 0.15s ease),
      box-shadow 0.6s ease;
  }

  /* La bordure émane quand on lui parle */
  .hyphe-field:focus-within {
    border-color: color-mix(
      in oklab,
      var(--color-green, var(--color-accent)),
      transparent 25%
    );
    box-shadow:
      0 0 0 4px
        color-mix(
          in oklab,
          var(--color-green, var(--color-accent)),
          transparent 92%
        ),
      0 4px 18px
        color-mix(
          in oklab,
          var(--color-green, var(--color-accent)),
          transparent 88%
        );
  }

  .hyphe-field input {
    flex: 1;
    min-width: 0;
    margin: 0;
    padding: 0.2em 0;
    background: transparent;
    border: none !important;
    border-radius: 0;
    box-shadow: none !important;
    outline: none !important;
    font-size: var(--scale-d2);
    color: var(--color-foreground);
    caret-color: var(--color-accent);
    text-align: center;
  }

  .hyphe-field input::placeholder {
    color: var(--color-subtle);
    font-style: italic;
  }

  .hyphe-clear {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    margin: 0;
    padding: 0.25em;
    background: transparent;
    border: none;
    border-radius: 999px;
    box-shadow: none;
    color: var(--color-subtle);
    cursor: pointer;
    transition: color var(--transition-fast, 0.15s ease);
  }

  .hyphe-clear:hover {
    color: var(--color-foreground);
  }

  /* Les racines descendent du pill */
  .roots {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    height: 58px;
    margin-top: -2px;
    pointer-events: none;
    color: var(--color-green, var(--color-accent));
    opacity: 0.18;
    transition: opacity 0.6s ease;
  }

  /* Le réseau s'éveille quand on lui parle */
  .hyphe:focus-within .roots {
    opacity: 0.38;
  }

  .roots svg {
    display: block;
    width: 100%;
    height: 100%;
  }

  .roots path {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.2;
    stroke-linecap: round;
    /* Les racines poussent au chargement */
    stroke-dasharray: 1;
    stroke-dashoffset: 1;
    animation: grow 1.1s ease-out forwards;
  }

  .roots path:nth-child(2n) {
    animation-delay: 0.25s;
  }

  .roots path:nth-child(3n) {
    animation-delay: 0.45s;
  }

  .roots path:nth-child(5n) {
    animation-delay: 0.65s;
  }

  @keyframes grow {
    to {
      stroke-dashoffset: 0;
    }
  }

  .hyphe-callout {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.8em;
    margin-top: 0.5em;
    font-size: var(--scale-d4, 0.75rem);
    color: var(--color-muted);
    animation: fadeIn var(--transition-fast, 0.15s) ease-out;
  }

  .hyphe-ask {
    display: inline-flex;
    align-items: center;
    gap: 0.4em;
    margin: 0;
    padding: 0.3em 0.8em;
    background: color-mix(in oklab, var(--color-accent), transparent 88%);
    border: none;
    border-radius: 999px;
    box-shadow: none;
    font-size: var(--scale-d4, 0.75rem);
    color: var(--color-accent);
    cursor: pointer;
    transition: all var(--transition-fast, 0.15s ease);
  }

  .hyphe-ask:hover {
    background: color-mix(in oklab, var(--color-accent), transparent 78%);
  }

  /* La réponse — de la prose sur une tige, comme l'IA du jardin */
  .hyphe-answer {
    position: relative;
    z-index: 1;
    margin-top: var(--space-d2, 0.75em);
    padding-left: 0.9em;
    border-left: 2px solid
      color-mix(
        in oklab,
        var(--color-green, var(--color-accent)),
        transparent 60%
      );
    text-align: left;
    animation: slideUp var(--transition-fast, 0.15s) ease-out;
  }

  .hyphe-answer header {
    display: flex;
    align-items: center;
    gap: 0.4em;
    margin-bottom: 0.35em;
    font-size: var(--scale-d4, 0.7rem);
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--color-muted);
  }

  .hyphe-answer header :global(.stnd-icon) {
    color: var(--color-accent);
  }

  .hyphe-answer-body {
    margin: 0;
    font-size: var(--scale-d2);
    line-height: 1.65;
    color: var(--color-foreground);
    word-break: break-word;
  }

  .hyphe-answer-body :global(p) {
    margin: 0.4em 0;
  }

  .hyphe-answer-body :global(p:first-child) {
    margin-top: 0;
  }

  .hyphe-answer-body :global(p:last-child) {
    margin-bottom: 0;
  }

  .hyphe-answer-body :global(ul),
  .hyphe-answer-body :global(ol) {
    padding-left: 1.4em;
    margin-block: 0.4em;
  }

  .hyphe-answer-body :global(li) {
    margin-block: 0.2em;
  }

  .hyphe-answer-body :global(a.hyphe-link) {
    color: var(--color-accent);
    text-decoration: underline;
    text-underline-offset: 2px;
    font-weight: 500;
  }

  .hyphe-answer-body :global(a.hyphe-link:hover) {
    opacity: 0.8;
  }

  .hyphe-answer.is-loading .hyphe-answer-body {
    font-style: italic;
    color: var(--color-muted);
    animation: breathe 2s ease-in-out infinite;
  }

  @keyframes fadeIn {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  @keyframes slideUp {
    from {
      opacity: 0;
      transform: translateY(8px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  @keyframes breathe {
    0%,
    100% {
      opacity: 0.55;
    }
    50% {
      opacity: 1;
    }
  }

  .hyphe-suggestions {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    margin-top: 0.25rem;
    font-size: var(--scale-d5, 0.7rem);
    flex-wrap: wrap;
  }

  .suggestion-chip {
    background: none;
    border: none;
    padding: 0;
    margin: 0;
    font: inherit;
    color: var(--color-muted);
    cursor: pointer;
    text-decoration: underline;
    text-underline-offset: 2px;
    transition: color var(--transition-fast, 0.15s ease);
  }

  .suggestion-chip:hover {
    color: var(--color-accent);
  }

  @media (prefers-reduced-motion: reduce) {
    .roots path {
      animation: none;
      stroke-dashoffset: 0;
    }

    .hyphe-answer.is-loading .hyphe-answer-body {
      animation: none;
    }
  }
</style>

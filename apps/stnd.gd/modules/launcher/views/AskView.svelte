<script>
  import { onMount, tick } from "svelte";
  import Icon from "@stnd/icon/Icon.svelte";
  import Loader from "@stnd/icon/Loader.svelte";
  import { navigate } from "astro:transitions/client";
  import { formatHypheResponse } from "../markdown.js";

  // Svelte 5 Runes for Props
  let { question = "", close = () => {} } = $props();

  let conversation = $state([]);
  let currentInput = $state("");
  let isLoading = $state(false);
  let threadEl = $state(null);
  let inputEl = $state(null);

  // Fonction pour envoyer une question à l'API
  async function askQuestion(text) {
    if (!text.trim()) return;

    // Ajouter le message utilisateur
    conversation = [...conversation, { role: "user", content: text }];
    isLoading = true;

    // Ajouter un message assistant temporaire pour le chargement
    const assistantIndex = conversation.length;
    conversation = [
      ...conversation,
      { role: "assistant", content: "Hyphe is thinking…", loading: true },
    ];

    try {
      const response = await fetch("/api/ai/ask", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ question: text }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Server error (${response.status})`);
      }

      const data = await response.json();

      // Mettre à jour le message assistant avec la réponse finale
      conversation = conversation.map((msg, i) => {
        if (i === assistantIndex) {
          return {
            role: "assistant",
            content: data.answer || "No response returned.",
            loading: false,
          };
        }
        return msg;
      });
    } catch (err) {
      conversation = conversation.map((msg, i) => {
        if (i === assistantIndex) {
          return {
            role: "assistant",
            content: err.message,
            error: true,
            loading: false,
          };
        }
        return msg;
      });
    } finally {
      isLoading = false;
    }
  }

  function handleSend() {
    if (isLoading || !currentInput.trim()) return;
    const text = currentInput;
    currentInput = "";
    askQuestion(text);
  }

  function handleThreadClick(e) {
    const link = e.target.closest("a");
    if (!link) return;
    const href = link.getAttribute("href");
    if (href && (href.startsWith("/") || href.startsWith("#"))) {
      e.preventDefault();
      close();
      navigate(href);
    }
  }

  // Suivre la conversation vers le bas
  $effect(() => {
    if (conversation.length > 0) {
      const _ = conversation[conversation.length - 1]?.content;
      tick().then(() => {
        threadEl?.scrollTo({ top: threadEl.scrollHeight, behavior: "smooth" });
      });
    }
  });

  onMount(() => {
    if (question) {
      askQuestion(question);
    } else {
      inputEl?.focus();
    }
  });
</script>

<div class="ask">
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <!-- The links inside are the interactive elements; this only catches their clicks to route them. -->
  <div class="thread" bind:this={threadEl} onclick={handleThreadClick}>
    {#if conversation.length === 0 && !isLoading}
      <div class="ask-empty">
        <Icon icon="ph:sparkle" width="26" height="26" />
        <p>
          Ask Hyphe — answers drawn from what your notes know.
        </p>
      </div>
    {/if}

    {#each conversation as msg, i (i)}
      {#if msg.role === "user"}
        <div class="q">{msg.content}</div>
      {:else}
        <div class="a" data-error={msg.error ? "" : undefined} data-loading={msg.loading ? "" : undefined}>
          <header>
            <Icon icon="ph:sparkle" width="13" height="13" />
            <span>Hyphe</span>
          </header>
          <div class="a-body">{@html formatHypheResponse(msg.content)}</div>
        </div>
      {/if}
    {/each}
  </div>

  <form
    class="ask-bar"
    onsubmit={(e) => {
      e.preventDefault();
      handleSend();
    }}
  >
    <input
      type="text"
      bind:this={inputEl}
      bind:value={currentInput}
      placeholder="Ask Hyphe…"
      disabled={isLoading}
      aria-label="Ask Hyphe"
    />
    <button
      type="submit"
      class="send"
      disabled={isLoading || !currentInput.trim()}
      aria-label="Send"
    >
      {#if isLoading}
        <Loader />
      {:else}
        <Icon icon="ph:paper-plane-right" />
      {/if}
    </button>
  </form>

  <!-- The horizon: a quiet window into the garden -->
  <div class="horizon" aria-hidden="true">
    <svg viewBox="0 0 400 44" preserveAspectRatio="xMidYMax meet">
      <path d="M18,44 Q20,26 14,12" />
      <path d="M34,44 Q33,32 38,24" />
      <path d="M92,44 Q95,22 90,6" />
      <path d="M108,44 Q106,34 112,28" />
      <path d="M170,44 Q173,30 168,18" />
      <path d="M232,44 Q229,24 236,10" />
      <path d="M247,44 Q248,36 244,30" />
      <path d="M310,44 Q312,28 306,16" />
      <path d="M368,44 Q365,34 370,22" />
      <path d="M383,44 Q384,38 380,32" />
    </svg>
  </div>
</div>

<style>
  .ask {
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    /* Bleed to the launcher edges so the input bar sits on the frame.
       Reads the shell's own inset rather than re-deriving it */
    margin: calc(var(--launcher-pad, var(--space)) * -1);
    padding: var(--space-2) var(--space-2) var(--space) var(--space-2);
  }

  /* A low pool of light, as if dusk through a pane */
  .ask::after {
    content: "";
    position: absolute;
    inset: auto 0 0 0;
    height: 7em;
    pointer-events: none;
    background: radial-gradient(
      120% 100% at 50% 100%,
      color-mix(in oklab, var(--color-green), transparent 91%),
      transparent 70%
    );
  }

  .thread {
    position: relative;
    z-index: var(--z-base);
    flex: 1;
    overflow-y: auto;
    min-height: 16rem;
    max-height: min(52vh, 26rem);
    padding-block: var(--space);
    padding-bottom: 2.2rem;
    display: flex;
    flex-direction: column;
    gap: var(--space-d2);
  }

  .ask-empty {
    margin: auto;
    padding: var(--space) 0;
    max-width: 26ch;
    text-align: center;
    font-family: var(--font-interface);
    color: var(--color-subtle);
  }

  .ask-empty :global(.stnd-icon) {
    color: var(--color-accent);
    opacity: 0.7;
  }

  .ask-empty p {
    margin: 0.75em 0 0;
    font-size: var(--scale-d2);
    line-height: 1.55;
  }

  /* La question — une petite étiquette */
  .q {
    align-self: flex-end;
    max-width: 80%;
    padding: var(--leading) var(--space-d2);
    border-radius: var(--radius);
    background: color-mix(in oklab, var(--color-accent), transparent 88%);
    color: var(--color-foreground);
    font-size: var(--scale-d2);
    line-height: 1.5;
    white-space: pre-wrap;
  }

  /* La voix du jardin — de la prose, pas une bulle */
  .a {
    align-self: stretch;
    max-width: 100%;
    padding-block: var(--space);
    font-family: var(--font-text);
    font-size: var(--scale);
    line-height: 1.65;
    color: var(--color-foreground);
  }

  .a header {
    display: inline-flex;
    align-items: center;
    gap: var(--space-d4);
    font-size: var(--scale-d3);
    font-family: var(--font-monospace);
    color: var(--color-muted);
    margin-bottom: var(--space-half);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  .a-body {
    word-break: break-word;
  }

  .a-body :global(p) {
    margin-block: 0.4em;
  }

  .a-body :global(p:first-child) {
    margin-top: 0;
  }

  .a-body :global(p:last-child) {
    margin-bottom: 0;
  }

  .a-body :global(ul),
  .a-body :global(ol) {
    padding-left: 1.4em;
    margin-block: 0.4em;
  }

  .a-body :global(li) {
    margin-block: 0.2em;
  }

  .a-body :global(a.hyphe-link) {
    color: var(--color-accent);
    text-decoration: underline;
    text-underline-offset: 2px;
    font-weight: 500;
    transition: opacity 0.15s ease;
  }

  .a-body :global(a.hyphe-link:hover) {
    opacity: 0.8;
  }

  .a-body :global(code) {
    font-size: 0.9em;
    padding: 0.1em 0.3em;
    border-radius: var(--radius);
    background: var(--color-surface-sunken);
  }



  .a[data-loading] {
    font-style: italic;
    color: var(--color-muted);
    animation: breathe 2s ease-in-out infinite;
  }

  .a[data-error] {
    border-left-color: color-mix(
      in oklab,
      var(--color-red),
      transparent 40%
    );
    color: var(--color-muted);
    font-size: var(--scale-d4);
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

  @media (prefers-reduced-motion: reduce) {
    .a[data-loading] {
      animation: none;
    }
  }

  /* La barre de saisie — posée sur le cadre */
  .ask-bar {
    position: relative;
    z-index: var(--z-base);
    display: flex;
    align-items: center;
    gap: var(--space-d3);
    margin: 0;
    padding: var(--space-d3) var(--space-d2);
    border-top: 1px solid var(--color-border);
  }

  .ask-bar input {
    flex: 1;
    min-width: 0;
    margin: 0;
    padding: 0.35em 0;
    background: transparent;
    border: none;
    border-radius: 0;
    box-shadow: none;
    outline: none;
    font-size: var(--scale-d2);
    color: var(--color-foreground);
    caret-color: var(--color-accent);
  }

  .ask-bar input::placeholder {
    color: var(--color-subtle);
    font-style: italic;
  }

  .send {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    margin: 0;
    padding: var(--space-d4);
    background: transparent;
    border: none;
    border-radius: var(--radius);
    box-shadow: none;
    color: var(--color-accent);
    cursor: pointer;
    transition: all var(--transition-fast);
  }

  .send:hover:not(:disabled) {
    background: var(--color-hover);
  }

  .send:disabled {
    color: var(--color-subtle);
    cursor: default;
  }

  .send :global(.spin) {
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  /* The blades */
  .horizon {
    position: absolute;
    inset: auto 0 0 0;
    height: 52px;
    pointer-events: none;
    color: var(--color-green);
    opacity: 0.24;
    z-index: 0;
  }

  .horizon svg {
    display: block;
    width: 100%;
    height: 100%;
  }

  .horizon path {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.3;
    stroke-linecap: round;
    transform-box: fill-box;
    transform-origin: bottom center;
    animation: sway 7s ease-in-out infinite alternate;
  }

  .horizon path:nth-child(2n) {
    animation-duration: 9s;
    animation-delay: -3s;
  }

  .horizon path:nth-child(3n) {
    animation-duration: 11s;
    animation-delay: -5s;
  }

  .horizon path:nth-child(5n) {
    animation-duration: 8s;
    animation-delay: -1.5s;
  }

  @keyframes sway {
    from {
      transform: rotate(-1.4deg);
    }
    to {
      transform: rotate(1.6deg);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .horizon path {
      animation: none;
    }
  }
</style>

<script>
  import { onMount } from "svelte";
  import Icon from "@stnd/icon/Icon.svelte";

  // Svelte 5 Runes for Props
  let { question = "" } = $props();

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

  // Suivre la conversation vers le bas
  $effect(() => {
    conversation.length;
    threadEl?.scrollTo({ top: threadEl.scrollHeight, behavior: "smooth" });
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
  <div class="thread" bind:this={threadEl}>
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
        <div class="a" class:is-error={msg.error} class:is-loading={msg.loading}>
          <header class="a-header">
            <Icon icon="ph:sparkle" width="13" height="13" />
            <span>Hyphe</span>
          </header>
          <div class="a-body">{msg.content}</div>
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
      <Icon
        icon={isLoading ? "ph:spinner" : "ph:paper-plane-right"}
        class={isLoading ? "spin" : ""}
      />
    </button>
  </form>
</div>

<style>
  .ask {
    display: flex;
    flex-direction: column;
    /* Bleed to the launcher edges so the input bar sits on the frame.
       Reads the shell's own inset rather than re-deriving it: guessing
       `var(--space)` here is what pushed the input past the left edge and
       clipped its placeholder whenever the two values disagreed. */
    margin: calc(var(--launcher-pad, var(--space)) * -1);
    padding: var(--space-2) var(--space-2) var(--space) var(--space-2);
  }

  .thread {
    flex: 1;
    overflow-y: auto;
    min-height: 16rem;
    max-height: min(52vh, 26rem);
    padding-block: var(--space);
    display: flex;
    flex-direction: column;
    gap: var(--space-d2, 0.75em);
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
    font-size: var(--size-sm);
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
    font-size: var(--size-sm);
    line-height: 1.5;
    white-space: pre-wrap;
  }

  /* La voix du jardin — de la prose, pas une bulle */
  .a {
    align-self: stretch;
    max-width: 100%;
    padding-block: var(--space);
    font-family: var(--font-text, inherit);
    font-size: var(--size);
    line-height: 1.65;
    color: var(--color-foreground);
    white-space: pre-wrap;
  }

  .a-header {
    display: inline-flex;
    align-items: center;
    gap: var(--space-d4, 0.35rem);
    font-size: var(--size-xs);
    font-family: var(--font-monospace, monospace);
    color: var(--color-muted);
    margin-bottom: var(--space-half);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  .a-body {
    white-space: pre-wrap;
  }



  .a.is-loading {
    font-style: italic;
    color: var(--color-muted);
    animation: breathe 2s ease-in-out infinite;
  }

  .a.is-error {
    border-left-color: color-mix(
      in oklab,
      var(--color-red, red),
      transparent 40%
    );
    color: var(--color-muted);
    font-size: var(--size-2xs, 0.75rem);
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
    .a.is-loading {
      animation: none;
    }
  }

  /* La barre de saisie — posée sur le cadre */
  .ask-bar {
    display: flex;
    align-items: center;
    gap: var(--space-d3, 0.5em);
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
    font-size: var(--size-sm);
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
    padding: var(--space-d4, 0.35em);
    background: transparent;
    border: none;
    border-radius: var(--radius);
    box-shadow: none;
    color: var(--color-accent);
    cursor: pointer;
    transition: all var(--transition-fast, 0.15s ease);
  }

  .send:hover:not(:disabled) {
    background: var(--color-surface-highest);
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
</style>

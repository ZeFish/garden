<script>
  import { onMount } from "svelte";
  import Icon from "@stnd/icon/Icon.svelte";

  // Svelte 5 Runes for Props
  let { question = "", back } = $props();

  let conversation = $state([]);
  let currentInput = $state("");
  let isLoading = $state(false);

  // Fonction pour envoyer une question à l'API
  async function askQuestion(text) {
    if (!text.trim()) return;

    // Ajouter le message utilisateur
    conversation = [...conversation, { role: "user", content: text }];
    isLoading = true;

    // Ajouter un message assistant temporaire pour le chargement
    const assistantIndex = conversation.length;
    conversation = [...conversation, { role: "assistant", content: "Réflexion en cours...", loading: true }];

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
        throw new Error(errData.error || `Erreur serveur (${response.status})`);
      }

      const data = await response.json();
      
      // Mettre à jour le message assistant avec la réponse finale
      conversation = conversation.map((msg, i) => {
        if (i === assistantIndex) {
          return { role: "assistant", content: data.answer || "Aucune réponse retournée.", loading: false };
        }
        return msg;
      });
    } catch (err) {
      conversation = conversation.map((msg, i) => {
        if (i === assistantIndex) {
          return { role: "assistant", content: `Erreur : ${err.message}`, error: true, loading: false };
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

  onMount(() => {
    if (question) {
      askQuestion(question);
    }
  });
</script>

<div class="ask-container flex flex-column h-full">
  <!-- En-tête -->
  <div class="flex items-center gap mb border-b pb px">
    <button class="back-btn ghost icon" onclick={back} title="Retour">
      <Icon icon="back" />
    </button>
    <div class="flex items-center gap-half">
      <Icon icon="ph:sparkles" class="accent-color" />
      <h2 class="mb-0 small bold uppercase tracking-wider">IA du Jardin</h2>
    </div>
  </div>

  <!-- Historique des messages -->
  <div class="messages-list flex-1 overflow-y px py-half rhythm">
    {#if conversation.length === 0 && !isLoading}
      <div class="empty-state center py-2 text-muted rhythm-compact">
        <Icon icon="ph:brain" width="40" height="40" class="muted mb-half" />
        <p class="small">Posez une question sur le contenu de vos notes.</p>
      </div>
    {/if}

    {#each conversation as msg}
      <div class="message flex flex-column {msg.role === 'user' ? 'align-end' : 'align-start'}">
        <div class="message-bubble small radius p-half {msg.role === 'user' ? 'bg-accent text-contrast' : 'bg-surface border'} {msg.loading ? 'loading-pulse' : ''} {msg.error ? 'border-danger text-danger' : ''}">
          {msg.content}
        </div>
      </div>
    {/each}
  </div>

  <!-- Barre d'envoi en bas -->
  <div class="input-bar border-t p-half bg-surface flex gap-half items-center">
    <input
      type="text"
      bind:value={currentInput}
      placeholder="Poser une autre question..."
      class="flex-1 px-half py-quarter small border radius"
      disabled={isLoading}
      onkeydown={(e) => e.key === "Enter" && handleSend()}
    />
    <button 
      class="btn icon primary small" 
      disabled={isLoading || !currentInput.trim()} 
      onclick={handleSend}
    >
      <Icon icon={isLoading ? "ph:spinner" : "ph:paper-plane-right"} class={isLoading ? "spin" : ""} />
    </button>
  </div>
</div>

<style>
  .ask-container {
    height: 100%;
    max-height: 480px; /* Aligné sur la hauteur standard du Launcher */
  }

  .messages-list {
    min-height: 250px;
    max-height: 380px;
  }

  .message-bubble {
    max-width: 85%;
    line-height: 1.5;
    white-space: pre-wrap;
  }

  .message-bubble.bg-accent {
    background: var(--color-accent);
    color: var(--color-accent-contrast, var(--color-paper));
  }

  .message-bubble.bg-surface {
    background: var(--color-surface-lowest);
    border: 1px solid var(--color-border);
  }

  .border-danger {
    border-color: var(--color-red) !important;
  }

  .text-danger {
    color: var(--color-red) !important;
  }

  .accent-color {
    color: var(--color-accent);
  }

  .loading-pulse {
    animation: pulse 1.5s infinite ease-in-out;
    font-style: italic;
    opacity: 0.8;
  }

  @keyframes pulse {
    0% { opacity: 0.6; }
    50% { opacity: 1; }
    100% { opacity: 0.6; }
  }

  .input-bar input {
    background: var(--color-surface-lowest);
    color: var(--color-foreground);
    border: 1px solid var(--color-border);
  }

  .input-bar input:focus {
    border-color: var(--color-accent);
    outline: none;
  }
</style>

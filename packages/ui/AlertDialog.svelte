<script>
  /**
   * @stnd/ui/AlertDialog.svelte
   * Standard UI Alert Dialog
   */
  let {
    open = $bindable(false),
    title = "Are you absolutely sure?",
    description = "This action cannot be undone.",
    confirmLabel = "Continue",
    cancelLabel = "Cancel",
    intent = "danger", // 'neutral' | 'danger'
    onconfirm,
    oncancel,
  } = $props();

  let dialog = $state();

  $effect(() => {
    if (open && dialog && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog && dialog.open) {
      dialog.close();
    }
  });

  function handleClose() {
    open = false;
    oncancel?.();
  }

  function handleConfirm() {
    open = false;
    onconfirm?.();
  }

  function handleKeydown(e) {
    if (e.key === "Escape") {
      e.preventDefault(); // Prevent default browser escape (which just closes it) so we can sync state
      handleClose();
    }
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog
  bind:this={dialog}
  class="std-dialog"
  onclose={handleClose}
  oncancel={(e) => {
    e.preventDefault();
    handleClose();
  }}
  onclick={(e) => {
    if (e.target === dialog) handleClose();
  }}
>
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="std-dialog-content no-rhythm"
    onclick={(e) => e.stopPropagation()}
    role="document"
  >
    <header class="std-dialog-header">
      <h3 class="std-dialog-title mb-half">{title}</h3>
      {#if description}
        <p class="std-dialog-desc muted small mb-0">{description}</p>
      {/if}
    </header>

    <footer class="std-dialog-footer">
      <button class="ghost" onclick={handleClose}>
        {cancelLabel}
      </button>
      <button
        class={intent === "danger" ? "danger" : "primary"}
        onclick={handleConfirm}
      >
        {confirmLabel}
      </button>
    </footer>
  </div>
</dialog>

<style>
  .std-dialog {
    background: transparent;
    border: none;
    padding: 0;
    margin: auto;
    max-width: 90vw;
    width: 400px;
    color: var(--color-foreground);
    border-radius: var(--radius);

    &::backdrop {
      background: var(--color-glass);
      backdrop-filter: var(--filter-glass);
      animation: fade-in var(--duration-fast) var(--ease-stnd);
    }

    &[open] {
      animation: scale-in var(--duration-fast) var(--ease-stnd);
    }
  }

  .std-dialog-content {
    background: var(--surface-mid);
    border: var(--border);
    border-radius: var(--radius);
    padding: var(--space);
    box-shadow: var(--shadow-raised), var(--shadow-glow);
  }

  .std-dialog-header {
    margin-bottom: var(--space);
  }

  .std-dialog-title {
    font-size: var(--size-lg);
    font-weight: 500;
    line-height: 1.2;
  }

  .std-dialog-footer {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-half);
  }

  @keyframes fade-in {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  @keyframes scale-in {
    from {
      opacity: 0;
      transform: scale(0.95);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }
</style>

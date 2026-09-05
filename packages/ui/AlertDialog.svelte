<script>
  /**
   * @component AlertDialog
   * @description A native `<dialog>`-based confirmation modal. Used
   * internally by `DialogManager`/`confirm()` — most consumers should call
   * `confirm()` from `@stnd/ui/dialog.js` instead of mounting this directly.
   *
   * @property {boolean} [open] - Bindable open state.
   * @property {string} [title] - Dialog title.
   * @property {string} [description] - Dialog body text.
   * @property {string} [confirmLabel] - Confirm button label.
   * @property {string} [cancelLabel] - Cancel button label.
   * @property {'neutral' | 'danger'} [intent] - Confirm button styling.
   * @property {() => void} [onconfirm] - Called when confirmed.
   * @property {() => void} [oncancel] - Called when cancelled or dismissed.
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
    <h4 class="std-dialog-title">{title}</h4>

    {#if description}
      <p class="std-dialog-desc">{description}</p>
    {/if}

    <footer class="std-dialog-footer">
      <button class="ghost" onclick={handleClose}>
        {cancelLabel}
      </button>
      <button
        class={intent === "danger" ? "destructive" : ""}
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
    padding: var(--space);
    margin: auto;
    max-width: 90vw;
    width: 400px;
    color: var(--color-foreground);
    user-select: none;
    background: var(--color-surface-high);
    backdrop-filter: var(--filter-glass);
    border-radius: var(--radius);
    box-shadow: var(--shadow-glow), var(--shadow-raised);

    &::backdrop {
      background: var(--color-glass);
      backdrop-filter: var(--filter-glass);
      animation: fade-in var(--duration-fast) var(--ease-stnd);
    }

    &[open] {
      animation: scale-in var(--duration-fast) var(--ease-stnd);
    }
  }

  .std-dialog-title {
    font-weight: var(--font-weight-bold);
  }
  .std-dialog-desc {
    margin-block-start: var(--space-half);
    color: var(--color-muted);
    font-size: var(--size-sm);
  }
  .std-dialog-footer {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-half);
    margin-block-start: var(--space);
  }

  @keyframes fade-in {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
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

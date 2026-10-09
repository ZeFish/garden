<script>
  import { tick } from "svelte";

  /** Native modal shell. Content/layout remain the caller's responsibility. */
  let {
    open = $bindable(false), label, children, class: className = "",
    style = "", onclose = () => {}, onkeydown = undefined,
  } = $props();
  let element = $state();

  function close() {
    if (!open) return;
    open = false;
    onclose();
  }

  $effect(() => {
    if (!element || !open) return;
    const dialog = element;
    const previous = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      tick().then(() => { if (previous?.isConnected) previous.focus?.(); });
    };
  });
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog bind:this={element} class="std-modal card {className}" {style} aria-label={label}
  oncancel={(event) => { event.preventDefault(); close(); }}
  onclose={() => { if (element && !element.open) close(); }}
  onkeydown={(event) => { event.stopPropagation(); onkeydown?.(event); }}
  onclick={(event) => {
    if (event.target !== element) return;
    const rect = element.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
  }}
>
  {@render children?.()}
</dialog>

<style>
  .std-modal {
    padding: 0;
    margin: auto;
    width: var(--dialog-width, min(90vw, 580px));
    max-width: calc(100vw - var(--space-2, 2rem));
    /* Not `auto`: on a fixed-position box with `inset: 0`, `auto` stretches the dialog to its
       max-height and leaves a void under the content. The dialog is as tall as what it holds. */
    height: var(--dialog-height, fit-content);
    max-height: var(--dialog-max-height, 88vh);
    overflow: hidden;
    background: var(--color-surface-overlay);
    color: var(--color-foreground);
    border: var(--border, 1px solid var(--color-border));
    border-radius: var(--radius);
    box-shadow: var(--shadow-xl, var(--shadow));
  }
  .std-modal[open] { display: flex; flex-direction: column; }
  /* A dialog is a card with no padding. The card's header and footer bleed to the card's edges
     with negative margins, which assumes the padding they cancel; with none, the header climbed
     out of the top (the title cut) and the footer out of the right edge (a button cut). */
  .std-modal > :global(header:first-child),
  .std-modal > :global(footer:last-child) {
    margin: 0;
  }
  .std-modal::backdrop {
    background: var(--color-scrim);
    backdrop-filter: var(--filter-blur);
  }
</style>

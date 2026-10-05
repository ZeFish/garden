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
    height: var(--dialog-height, auto);
    max-height: var(--dialog-max-height, 88vh);
    overflow: hidden;
    background: var(--color-surface-light-2);
    color: var(--color-foreground);
    border: var(--border, 1px solid var(--color-border));
    border-radius: var(--radius);
    box-shadow: var(--shadow-xl, var(--shadow));
  }
  .std-modal[open] { display: flex; flex-direction: column; }
  .std-modal::backdrop {
    background: var(--color-backdrop, color-mix(in oklch, var(--color-dark, #000) 65%, transparent));
    backdrop-filter: var(--filter-blur, blur(8px));
  }
</style>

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
<dialog bind:this={element} class="std-modal {className}" {style} aria-label={label}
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
    max-width: calc(100vw - 32px);
    height: var(--dialog-height, auto);
    max-height: var(--dialog-max-height, 88vh);
    overflow: hidden;
    background: var(--color-surface-low);
    color: var(--color-foreground);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-raised);
  }
  .std-modal[open] { display: flex; flex-direction: column; }
  .std-modal::backdrop { background: rgb(0 0 0 / 0.65); backdrop-filter: blur(8px); }
</style>

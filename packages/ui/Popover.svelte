<script>
  /**
   * @component Popover
   * @description An anchored, non-modal popup for forms and controls. The `trigger` snippet receives the
   * native-button attributes to spread on ONE button (no nested button wrapper); focus moves
   * into the popup when it opens and returns to the trigger when it closes. A click outside
   * closes it.
   *
   * @property {boolean} [open] - Whether the popup is open. Bindable.
   * @property {string} label - Accessible name of the popup.
   * @property {import('svelte').Snippet<[object]>} trigger - Renders the button; spread the
   *   argument on it.
   * @property {import('svelte').Snippet} [children] - The popup content.
   * @property {"start" | "end"} [align] - Which edge of the trigger the popup lines up with.
   *   Defaults to "start".
   * @property {"bottom" | "top"} [side] - Which side of the trigger it opens on. Defaults to
   *   "bottom".
   * @property {string} [class] - Extra classes on the root.
   * @property {() => void} [onclose] - Called when the popup closes.
   *
   * @example svelte
   * <Popover bind:open label="Filters">
   *   {#snippet trigger(attrs)}<button {...attrs}>Filters</button>{/snippet}
   *   <form>…</form>
   * </Popover>
   */
  import { tick } from "svelte";
  import "./menu.css";

  let {
    open = $bindable(false), label, trigger, children, align = "start",
    side = "bottom", class: className = "", onclose = () => {},
  } = $props();
  const id = $props.id();
  let root = $state();
  let content = $state();
  let triggerElement;

  $effect(() => {
    if (!open || !content) return;
    const popup = content;
    const triggerButton = triggerElement;
    return () => {
      if (popup.contains(document.activeElement) || document.activeElement === document.body) {
        triggerButton?.focus();
      }
    };
  });

  function close(restore = false) {
    open = false;
    if (restore) triggerElement?.focus();
    onclose();
  }
  function toggle(event) {
    triggerElement = event.currentTarget;
    if (open) close();
    else {
      open = true;
      tick().then(() => content?.querySelector("input, button, select, textarea, [tabindex]")?.focus());
    }
  }
</script>

<svelte:window onclick={(event) => { if (open && !root?.contains(event.target)) close(); }} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div bind:this={root} class="std-popover {className}"
  onkeydown={(event) => {
    if (open && event.key === "Escape") {
      event.stopPropagation(); event.preventDefault(); close(true);
    }
  }}>
  {@render trigger({
    type: "button", "aria-haspopup": "dialog", "aria-expanded": open,
    "aria-controls": id, onclick: toggle,
  })}
  {#if open}
    <div bind:this={content} {id} class="std-menu-content std-popover-content no-rhythm"
      class:align-end={align === "end"} class:above={side === "top"}
      role="dialog" aria-label={label} tabindex="-1"
      onkeydown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") { event.preventDefault(); close(true); }
      }}
      onfocusout={(event) => {
        if (event.relatedTarget && !root?.contains(event.relatedTarget)) close();
      }}
    >
      {@render children?.()}
    </div>
  {/if}
</div>

<style>
  .std-popover { position: relative; display: inline-block; }
  .std-popover-content {
    position: absolute; top: 100%; left: 0; margin-top: var(--space-d2);
    width: max-content; min-width: 180px; max-width: min(320px, calc(100vw - var(--space)));
    max-height: 70vh; overflow-y: auto; z-index: var(--z-dropdown);
  }
  .align-end { left: auto; right: 0; }
  .above { top: auto; bottom: 100%; margin-top: 0; margin-bottom: var(--space-d2); }
</style>

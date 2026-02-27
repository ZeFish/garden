<script>
  import { setContext } from "svelte";

  /**
   * @typedef {Object} DropdownProps
   * @property {import('svelte').Snippet} trigger - The trigger element
   * @property {import('svelte').Snippet} children - The menu items
   * @property {'start' | 'end'} [align] - Alignment of the dropdown
   * @property {string} [class] - Optional class
   */

  /** @type {DropdownProps} */
  let {
    trigger,
    children,
    align = "start",
    class: className = "",
    ...props
  } = $props();

  let open = $state(false);
  let triggerElement = $state();
  let menuElement = $state();

  function toggle() {
    open = !open;
  }

  function close() {
    open = false;
  }

  setContext("dropdown", {
    close,
  });

  function handleWindowClick(e) {
    if (
      open &&
      menuElement &&
      !menuElement.contains(e.target) &&
      (!triggerElement || !triggerElement.contains(e.target))
    ) {
      close();
    }
  }

  function handleKeydown(e) {
    if (!open) return;
    if (e.key === "Escape") {
      close();
      triggerElement?.focus();
    }
  }
</script>

<svelte:window onclick={handleWindowClick} onkeydown={handleKeydown} />

<div class="std-dropdown {className}" {...props}>
  <div
    bind:this={triggerElement}
    class="std-dropdown-trigger"
    onclick={toggle}
    role="button"
    tabindex="0"
    onkeydown={(e) => (e.key === "Enter" || e.key === " ") && toggle()}
    aria-haspopup="menu"
    aria-expanded={open}
  >
    {@render trigger?.()}
  </div>

  {#if open}
    <div
      bind:this={menuElement}
      class="std-dropdown-content no-rhythm"
      class:align-end={align === "end"}
      role="menu"
    >
      {@render children?.()}
    </div>
  {/if}
</div>

<style>
  .std-dropdown {
    position: relative;
    display: inline-block;
  }

  .std-dropdown-trigger {
    display: inline-flex;
    cursor: pointer;
  }

  .std-dropdown-content {
    position: absolute;
    top: 100%;
    margin-top: var(--space-d2);
    padding: var(--space-d4);
    z-index: var(--z-dropdown);
    min-width: var(--space-6);
    background: var(--surface-low);
    backdrop-filter: var(--filter-glass);
    border: none;
    border-radius: var(--radius-sm);
    box-shadow: var(--shadow-glow), var(--shadow-raised), var(--shadow-ring);
    display: flex;
    flex-direction: column;
    animation: slide-in var(--transition-fast);
    transform-origin: top left;
    background-image: var(--effect-grain);

    &.align-end {
      right: 0;
      transform-origin: top right;
    }

    * {
      text-shadow: none !important;
    }
  }

  @keyframes slide-in {
    from {
      opacity: 0;
      transform: scale(0.95) translateY(-5px);
    }
    to {
      opacity: 1;
      transform: scale(1) translateY(0);
    }
  }
</style>

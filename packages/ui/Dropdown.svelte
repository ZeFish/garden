<script>
  import { setContext, tick } from "svelte";
  import "./menu.css";
  import { menuItems, navigateMenu } from "./menu.js";

  /**
   * @component Dropdown
   * @description Accessible, keyboard-navigable dropdown menu. Use the
   * `trigger` slot for the button that opens it, the default slot for its
   * items — typically `<DropdownItem>`/`<DropdownLabel>`/`<DropdownSeparator>`.
   */

  /**
   * @typedef {Object} DropdownProps
   * @property {import('svelte').Snippet} trigger - The trigger element
   * @property {import('svelte').Snippet} children - The menu items
   * @property {'start' | 'end'} [align] - Alignment of the dropdown
   * @property {string} [class] - Optional class
   * @property {string} [label] - Accessible native trigger label (recommended)
   * @property {string} [triggerClass] - Classes on the native trigger
   * @property {boolean} [open] - Bindable open state
   */

  /** @type {DropdownProps} */
  let {
    trigger,
    children,
    align = "start",
    class: className = "",
    label = "",
    triggerClass = "",
    open = $bindable(false),
    ...props
  } = $props();

  let triggerElement = $state();
  let menuElement = $state();
  const id = $props.id();

  function toggle() {
    open = !open;
    if (open) tick().then(() => {
      if (open && menuElement) (menuItems(menuElement)[0] ?? menuElement).focus();
    });
  }

  function close(restore = true) {
    open = false;
    if (restore) (triggerElement?.querySelector("button, a") ?? triggerElement)?.focus();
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
      close(false);
    }
  }

  function triggerKeydown(e) {
    if (e.key === "ArrowDown") { e.preventDefault(); if (!open) toggle(); }
    // Legacy wrapper: native children already synthesize their own click.
    else if (e.target === e.currentTarget && !label && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault(); toggle();
    }
  }
</script>

<svelte:window onclick={handleWindowClick} />

<div class="std-dropdown {className}" {...props}>
  {#if label}
    <button bind:this={triggerElement} type="button" class={triggerClass}
      aria-label={label} title={label} aria-haspopup="menu" aria-expanded={open} aria-controls={id}
      onclick={toggle} onkeydown={triggerKeydown}>
      {@render trigger?.()}
    </button>
  {:else}
  <div
    bind:this={triggerElement}
    class="std-dropdown-trigger"
    onclick={toggle}
    role="button"
    tabindex="0"
    onkeydown={triggerKeydown}
    aria-haspopup="menu"
    aria-expanded={open}
    aria-controls={id}
  >
    {@render trigger?.()}
  </div>
  {/if}

  {#if open}
    <div
      bind:this={menuElement}
      {id}
      class="std-menu-content std-dropdown-content no-rhythm"
      class:align-end={align === "end"}
      role="menu"
      aria-label={label || undefined}
      tabindex="-1"
      onkeydown={(event) => navigateMenu(event, menuElement, close)}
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
    min-width: var(--space-6);
    max-height: 70vh;
    overflow-y: auto;
    z-index: var(--z-dropdown, 1000);

    &.align-end {
      right: 0;
      transform-origin: top right;
    }
  }
</style>

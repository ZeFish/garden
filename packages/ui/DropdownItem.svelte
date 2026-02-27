<script>
  import { getContext } from "svelte";
  import Icon from "@stnd/icon/Icon.svelte";

  /**
   * @typedef {Object} DropdownItemProps
   * @property {import('svelte').Snippet} [children] - Item label
   * @property {string} [label] - Label as a string
   * @property {string} [icon] - Icon name
   * @property {string} [shortcut] - Shortcut text (e.g. ⌘C)
   * @property {boolean} [disabled] - Disabled state
   * @property {boolean} [destructive] - Destructive state
   * @property {string} [href] - Link URL
   * @property {(e: MouseEvent) => void} [onclick] - Click handler
   */

  /** @type {DropdownItemProps} */
  let {
    children,
    label,
    icon,
    shortcut,
    disabled = false,
    destructive = false,
    href,
    onclick,
    ...props
  } = $props();

  const ctx = getContext("dropdown");

  function handleClick(e) {
    if (disabled) {
      e.preventDefault();
      return;
    }
    onclick?.(e);
    ctx?.close();
  }
</script>

{#snippet content()}
  {#if icon}
    <div class="item-icon">
      <Icon {icon} width="1em" height="1em" />
    </div>
  {/if}

  <span class="item-label">
    {#if children}
      {@render children()}
    {:else}
      {label}
    {/if}
  </span>

  {#if shortcut}
    <span class="item-shortcut">{shortcut}</span>
  {/if}
{/snippet}

{#if href && !disabled}
  <a
    {href}
    class="std-dropdown-item"
    class:destructive
    onclick={handleClick}
    role="menuitem"
    {...props}
  >
    {@render content()}
  </a>
{:else}
  <button
    type="button"
    class="std-dropdown-item"
    class:disabled
    class:destructive
    onclick={handleClick}
    role="menuitem"
    aria-disabled={disabled}
    {disabled}
    {...props}
  >
    {@render content()}
  </button>
{/if}

<style>
  .std-dropdown-item {
    all: unset;
    display: flex;
    width: 100%;
    box-sizing: border-box;
    align-items: center;
    gap: 0;
    padding: 0 var(--space-d4);
    border-radius: var(--radius-sm);
    font-size: var(--size-sm);
    font-family: var(--font-interface);
    color: var(--color-foreground);
    cursor: pointer;
    user-select: none;
    transition: all var(--transition-fast);
    min-height: var(--space);
    text-decoration: none;
  }

  .std-dropdown-item:hover:not(.disabled) {
    background: var(--surface-high);
    box-shadow: var(--shadow-raised);
  }
  .std-dropdown-item:active:not(.disabled) {
    background: var(--surface-lowest);
    box-shadow: var(--shadow-inset);
  }

  .std-dropdown-item.disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .std-dropdown-item.destructive {
    color: var(--color-red);
  }
  .std-dropdown-item:hover.destructive {
    background: var(--color-red);
    color: var(--color-on-accent);
  }

  .item-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--color-muted);
  }

  .std-dropdown-item:hover .item-icon {
    color: var(--color-foreground);
  }

  .item-label {
    flex: 1;
    white-space: nowrap;
  }

  .item-shortcut {
    font-size: var(--size-3xs);
    color: var(--color-muted);
    letter-spacing: 0.1em;
    padding-left: var(--space);
  }
</style>

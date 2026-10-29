<script>
  import { getContext } from "svelte";
  import Icon from "@stnd/icon/Icon.svelte";

  /**
   * @component ContextMenuItemCheckbox
   * @description A checkable row inside a `<ContextMenu>`'s `content` slot.
   */

  /**
   * @typedef {Object} ContextMenuItemCheckboxProps
   * @property {import('svelte').Snippet} [children] - Item label
   * @property {string} [label] - Label as a string
   * @property {boolean} [checked] - Checked state
   * @property {boolean} [disabled] - Disabled state
   * @property {(checked: boolean) => void} [onCheckedChange] - Change handler
   */

  /** @type {ContextMenuItemCheckboxProps} */
  let {
    children,
    label,
    checked = $bindable(false),
    disabled = false,
    onCheckedChange,
    ...props
  } = $props();

  const ctx = getContext("context-menu");

  function handleClick(e) {
    if (disabled) return;
    checked = !checked;
    onCheckedChange?.(checked);
    // Usually checkboxes don't close the menu immediately in all implementations,
    // but for context menus they often do, or stay open if you use e.stopPropagation().
    // We'll follow the standard and close it unless the user prevents it.
    ctx?.close();
  }
</script>

<button
  type="button"
  class="context-menu-item"
  onclick={handleClick}
  role="menuitemcheckbox"
  aria-checked={checked}
  aria-disabled={disabled}
  {disabled}
  {...props}
>
  <div class="item-check">
    {#if checked}
      <Icon icon="check" />
    {/if}
  </div>

  <span class="item-label">
    {#if children}
      {@render children()}
    {:else}
      {label}
    {/if}
  </span>
</button>

<style>
  .context-menu-item {
    all: unset;
    display: flex;
    width: 100%;
    box-sizing: border-box;
    align-items: center;
    gap: 0;
    padding: 0 var(--space-d4);
    border-radius: var(--radius);
    font-size: var(--scale-d2);
    font-family: var(--font-interface);
    color: var(--color-foreground);
    cursor: pointer;
    user-select: none;
    transition: all var(--transition-fast);
    min-height: var(--space);
  }

  .context-menu-item:hover:not([aria-disabled="true"], :disabled) {
    background: var(--color-hover);
    box-shadow: var(--shadow);
  }
  .context-menu-item:active:not([aria-disabled="true"], :disabled) {
    background: var(--color-surface-sunken);
    box-shadow: var(--shadow-inset);
  }

  .context-menu-item:is([aria-disabled="true"], :disabled) {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .item-check {
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .item-label {
    flex: 1;
    white-space: nowrap;
  }
</style>

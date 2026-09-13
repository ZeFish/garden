<script>
  import { getContext } from "svelte";
  import Icon from "@stnd/icon/Icon.svelte";

  /**
   * @component ContextMenuItem
   * @description One clickable row inside a `<ContextMenu>`'s `content` slot.
   */

  /**
   * @typedef {Object} ContextMenuItemProps
   * @property {import('svelte').Snippet} [children] - Item label
   * @property {string} [label] - Label as a string
   * @property {string} [icon] - Icon name
   * @property {string} [shortcut] - Shortcut text (e.g. ⌘C)
   * @property {boolean} [disabled] - Disabled state
   * @property {boolean} [destructive] - Destructive state
   * @property {() => void} [onclick] - Click handler
   */

  /** @type {ContextMenuItemProps & import('svelte/elements').HTMLButtonAttributes} */
  let {
    children,
    label,
    icon,
    shortcut,
    disabled = false,
    destructive = false,
    onclick,
    ...props
  } = $props();

  const ctx = getContext("context-menu");

  function handleClick(e) {
    if (disabled) return;
    onclick?.(e);
    ctx?.close();
  }
</script>

<button
  type="button"
  class="std-menu-item"
  class:disabled
  class:destructive
  onclick={handleClick}
  role="menuitem"
  aria-disabled={disabled}
  {disabled}
  {...props}
>
  {#if icon}
    <div class="item-icon">
      <Icon {icon} width="1rem" height="1rem" />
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
</button>

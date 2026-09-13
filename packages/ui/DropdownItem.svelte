<script>
  import { getContext } from "svelte";
  import Icon from "@stnd/icon/Icon.svelte";

  /**
   * @component DropdownItem
   * @description One clickable row inside a `<Dropdown>`. Either provide
   * `label` or the `children` snippet, not both.
   */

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

  /** @type {DropdownItemProps & import('svelte/elements').HTMLAttributes<HTMLElement>} */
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
    class="std-menu-item"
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
    class="std-menu-item"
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

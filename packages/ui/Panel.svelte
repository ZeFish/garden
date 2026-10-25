<script>
  /**
   * @component Panel
   * @description Universal floating surface panel (`.panel`).
   * Supports 4 positions (`position="left" | "right" | "top-center" | "bottom-center"`)
   * and collapse modes (`collapse="handle" | "icon" | "rail" | "none"`).
   *
   * @example
   *   <Panel position="right" title="Inspector" id="inspector-panel" width="320px">
   *     <p>Panel content here</p>
   *   </Panel>
   */
  import { onMount } from "svelte";

  /**
   * @typedef {Object} PanelProps
   * @property {'left' | 'right' | 'top-center' | 'bottom-center'} [position] - Viewport anchor position
   * @property {'left' | 'right'} [side] - Legacy alias for position
   * @property {'handle' | 'icon' | 'rail' | 'none'} [collapse] - Minimized behavior
   * @property {string} [title] - Optional header title
   * @property {string} [width] - Panel open width (CSS value)
   * @property {string} [id] - Optional ID for localStorage pin persistence
   * @property {boolean} [open] - Open state
   * @property {boolean} [pinned] - Pinned state
   * @property {import('svelte').Snippet} [children] - Panel body content
   */

  /** @type {PanelProps} */
  let {
    position: propPosition,
    side,
    collapse = "handle",
    title = "",
    width = "280px",
    id = "",
    open = $bindable(false),
    pinned = $bindable(false),
    children,
  } = $props();

  const position = $derived(propPosition ?? side ?? "right");
  const isHorizontal = $derived(position === "top-center" || position === "bottom-center");
  const storageKey = $derived(id ? `panel-pinned:${id}` : "");

  onMount(() => {
    if (collapse === "none") {
      open = true;
      pinned = true;
      return;
    }
    if (storageKey) {
      try {
        pinned = localStorage.getItem(storageKey) === "true";
        if (pinned) open = true;
      } catch {
        // localStorage unavailable
      }
    }
  });

  function toggleOpen() {
    open = !open;
    if (!open && pinned) {
      pinned = false;
      persistPin(false);
    }
  }

  function togglePin() {
    pinned = !pinned;
    persistPin(pinned);
  }

  function closePanel() {
    if (pinned || collapse === "none") return;
    open = false;
  }

  /** @param {boolean} value */
  function persistPin(value) {
    if (!storageKey) return;
    try {
      if (value) {
        localStorage.setItem(storageKey, "true");
      } else {
        localStorage.removeItem(storageKey);
      }
    } catch {
      // localStorage unavailable
    }
  }

  function handleKeydown(/** @type {KeyboardEvent} */ e) {
    if (e.key === "Escape" && open && !pinned && collapse !== "none") {
      open = false;
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<!-- Overlay: closes panel on outside click when open and not pinned -->
{#if open && !pinned && collapse !== "none"}
  <div
    class="panel-overlay"
    onclick={closePanel}
    role="presentation"
    aria-hidden="true"
  ></div>
{/if}

<!-- Trigger button for collapse="icon" mode -->
{#if collapse === "icon" && !open}
  <button
    type="button"
    class="panel panel-icon-trigger"
    class:pos-left={position === "left"}
    class:pos-right={position === "right"}
    class:pos-top={position === "top-center"}
    class:pos-bottom={position === "bottom-center"}
    onclick={toggleOpen}
    aria-label={title ? `Open ${title}` : "Open panel"}
    aria-expanded={false}
  >
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      {#if isHorizontal}
        <circle cx="12" cy="12" r="1.5" />
        <circle cx="6" cy="12" r="1.5" />
        <circle cx="18" cy="12" r="1.5" />
      {:else}
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
        <line x1={position === "right" ? "15" : "9"} y1="3" x2={position === "right" ? "15" : "9"} y2="21" />
      {/if}
    </svg>
  </button>
{/if}

<div
  class="panel-root"
  class:pos-left={position === "left"}
  class:pos-right={position === "right"}
  class:pos-top={position === "top-center"}
  class:pos-bottom={position === "bottom-center"}
  class:is-horizontal={isHorizontal}
  class:is-open={open || collapse === "none"}
  class:is-pinned={pinned || collapse === "none"}
  style="--panel-width: {width}"
>
  {#if collapse === "handle"}
    <!-- Handle strip -->
    <button
      class="panel-handle"
      onclick={toggleOpen}
      aria-label={open ? "Close panel" : "Open panel"}
      aria-expanded={open}
    >
      <span class="handle-line"></span>
      <span class="handle-icon" aria-hidden="true">
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="9 18 15 12 9 6"></polyline>
        </svg>
      </span>
    </button>
  {/if}

  <!-- Floating Body: pure .panel primitive -->
  <div class="panel panel-body" aria-hidden={!open && collapse !== "none"}>
    {#if title || collapse !== "none"}
      <div class="panel-header">
        {#if title}
          <span class="panel-title">{title}</span>
        {/if}
        {#if collapse !== "none"}
          <button
            class="panel-pin"
            class:is-pinned={pinned}
            onclick={togglePin}
            aria-label={pinned ? "Unpin panel" : "Pin panel open"}
            aria-pressed={pinned}
            title={pinned ? "Unpin panel" : "Pin panel"}
          >
            {#if pinned}
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="12" y1="17" x2="12" y2="22"/>
                <path fill="currentColor" d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/>
              </svg>
            {:else}
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="12" y1="17" x2="12" y2="22"/>
                <path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/>
              </svg>
            {/if}
          </button>
        {/if}
      </div>
    {/if}

    <div class="panel-content">
      {@render children?.()}
    </div>
  </div>
</div>

<style>
  /* ── Root ─────────────────────────────────────────────────── */
  .panel-root {
    --panel-handle-width: 6px;
    --panel-z: var(--z-header, 500);

    position: fixed;
    z-index: var(--panel-z);
    display: flex;
    align-items: stretch;
    pointer-events: none;
  }

  .panel-root.is-open {
    pointer-events: auto;
  }

  .panel-root.pos-right {
    top: calc(var(--window-inset, 8px) + env(safe-area-inset-top, 0px));
    bottom: calc(var(--window-inset, 8px) + env(safe-area-inset-bottom, 0px));
    right: calc(var(--window-inset, 8px) + env(safe-area-inset-right, 0px));
    flex-direction: row-reverse;
  }

  .panel-root.pos-left {
    top: calc(var(--window-inset, 8px) + env(safe-area-inset-top, 0px));
    bottom: calc(var(--window-inset, 8px) + env(safe-area-inset-bottom, 0px));
    left: calc(var(--window-inset, 8px) + env(safe-area-inset-left, 0px));
    flex-direction: row;
  }

  .panel-root.pos-top {
    top: calc(var(--window-inset, 8px) + env(safe-area-inset-top, 0px));
    left: 50%;
    transform: translateX(-50%);
    flex-direction: column;
  }

  .panel-root.pos-bottom {
    bottom: calc(var(--window-inset, 8px) + env(safe-area-inset-bottom, 0px));
    left: 50%;
    transform: translateX(-50%);
    flex-direction: column-reverse;
  }

  /* ── Handle ───────────────────────────────────────────────── */
  .panel-handle {
    pointer-events: auto;
    flex-shrink: 0;
    width: var(--panel-handle-width);
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--space-d2, 0.25rem);
    background: transparent;
    border: none;
    padding: 0;
    cursor: pointer;
    position: relative;
    z-index: 1;
    transition: background var(--transition, 200ms ease);

    &:hover,
    &:focus-visible {
      background: oklch(from var(--color-foreground, currentColor) l c h / 0.06);
      outline: none;

      .handle-line {
        opacity: 1;
        background: var(--color-accent, currentColor);
      }

      .handle-icon {
        opacity: 1;
      }
    }
  }

  .handle-line {
    width: 2px;
    height: 2rem;
    border-radius: 999px;
    background: oklch(from var(--color-foreground, currentColor) l c h / 0.25);
    opacity: 0.6;
    transition: background var(--transition, 200ms ease), opacity var(--transition, 200ms ease);
  }

  .handle-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    opacity: 0.5;
    color: var(--color-foreground, currentColor);
    transition: opacity var(--transition, 200ms ease), transform var(--transition, 200ms ease);

    .pos-right & {
      transform: rotate(180deg);
    }
    .pos-left & {
      transform: rotate(0deg);
    }
    .is-open.pos-right & {
      transform: rotate(0deg);
    }
    .is-open.pos-left & {
      transform: rotate(180deg);
    }
  }

  .is-pinned .panel-handle {
    opacity: 0;
    pointer-events: none;
    width: 0;
    overflow: hidden;
  }

  /* ── Icon Trigger ─────────────────────────────────────────── */
  .panel-icon-trigger {
    position: fixed;
    z-index: var(--panel-z, 500);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: calc(var(--space) + var(--space-half));
    height: calc(var(--space) + var(--space-half));
    padding: 0;
    margin: 0;
    cursor: pointer;
    color: var(--color-muted);
    transition:
      color var(--transition-fast),
      background var(--transition-fast);

    &:hover {
      color: var(--color-foreground);
      background: var(--color-surface-overlay);
    }
  }

  .panel-icon-trigger.pos-right {
    top: calc(var(--header-offset, 0px) + var(--window-inset, 8px) + env(safe-area-inset-top, 0px));
    right: calc(var(--window-inset, 8px) + env(safe-area-inset-right, 0px));
  }
  .panel-icon-trigger.pos-left {
    top: calc(var(--header-offset, 0px) + var(--window-inset, 8px) + env(safe-area-inset-top, 0px));
    left: calc(var(--window-inset, 8px) + env(safe-area-inset-left, 0px));
  }
  .panel-icon-trigger.pos-top {
    top: calc(var(--header-offset, 0px) + var(--window-inset, 8px) + env(safe-area-inset-top, 0px));
    left: 50%;
    transform: translateX(-50%);
  }
  .panel-icon-trigger.pos-bottom {
    bottom: calc(var(--window-inset, 8px) + env(safe-area-inset-bottom, 0px));
    left: 50%;
    transform: translateX(-50%);
  }

  /* ── Panel body (.panel primitive) ─────────────────────────── */
  .panel-body {
    width: 0;
    opacity: 0;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    transition:
      width var(--transition, 200ms ease),
      height var(--transition, 200ms ease),
      opacity var(--transition, 200ms ease);
    min-width: 0;

    .is-open & {
      width: var(--panel-width, 280px);
      opacity: 1;
    }
  }

  .is-horizontal .panel-body {
    width: auto;
    height: 0;

    .is-open & {
      width: auto;
      height: auto;
      max-width: calc(100vw - var(--space) * 4);
    }
  }

  /* ── Header ───────────────────────────────────────────────── */
  .panel-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-d2, 0.25rem);
    padding: var(--space-d4) var(--space-d2);
    border-block-end: var(--border, 1px solid var(--color-border));
    flex-shrink: 0;
    min-height: calc(var(--space) + var(--space-half));
  }

  .panel-title {
    font-family: var(--font-interface, sans-serif);
    font-size: var(--scale-d2, 0.875rem);
    font-weight: 600;
    color: var(--color-foreground, currentColor);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    flex: 1;
  }

  /* ── Pin button ───────────────────────────────────────────── */
  .panel-pin {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: calc(var(--space) + var(--trim));
    height: calc(var(--space) + var(--trim));
    border-radius: var(--radius-sm);
    border: none;
    background: transparent;
    color: var(--color-subtle, currentColor);
    cursor: pointer;
    transition:
      background var(--transition-fast),
      color var(--transition-fast);

    &:hover,
    &:focus-visible {
      background: var(--color-surface-overlay);
      color: var(--color-foreground, currentColor);
      outline: none;
    }

    &.is-pinned {
      color: var(--color-accent, currentColor);
      background: color-mix(in oklch, var(--color-accent) 12%, transparent);
    }
  }

  /* ── Content ──────────────────────────────────────────────── */
  .panel-content {
    flex: 1;
    overflow-y: auto;
    overflow-x: hidden;
    padding: var(--space-d2);
    min-width: var(--panel-width, 280px);
  }

  .is-horizontal .panel-content {
    min-width: auto;
    overflow: visible;
  }

  /* ── Overlay ──────────────────────────────────────────────── */
  .panel-overlay {
    position: fixed;
    inset: 0;
    z-index: calc(var(--panel-z, 500) - 2);
    background: transparent;
    cursor: default;
  }
</style>

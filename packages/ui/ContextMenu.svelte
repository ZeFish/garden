<script>
  /**
   * @component ContextMenu
   * @description Right-click menu, or a controlled menu for virtualized or delegated targets. Wrap a region
   * in it and the menu opens at the pointer on right-click (Control-click stays native); or
   * drive it yourself with `open` and a viewport `position`. Arrow keys, Home, End and Escape
   * work as in a native menu, and focus returns to where it was.
   *
   * @property {import('svelte').Snippet} [children] - The region that answers a right-click.
   *   Leave it out for a controlled menu.
   * @property {import('svelte').Snippet} [content] - The menu items (`ContextMenuItem`,
   *   `ContextMenuItemCheckbox`, `ContextMenuSeparator`, `ContextMenuLabel`).
   * @property {boolean} [open] - Whether the menu is open. Bindable.
   * @property {{ x: number, y: number } | null} [position] - Viewport coordinates for a
   *   controlled menu; by default the right-click point.
   * @property {string} [label] - Accessible name of the menu. Defaults to "Actions".
   * @property {() => void} [onclose] - Called when the menu closes, so a controlled target can
   *   follow.
   * @property {string} [class] - Extra classes on the trigger region.
   *
   * @example svelte
   * <ContextMenu>
   *   <div>Right-click here</div>
   *   {#snippet content()}
   *     <ContextMenuItem onclick={rename}>Rename</ContextMenuItem>
   *   {/snippet}
   * </ContextMenu>
   */
  import { setContext, tick } from "svelte";
  import "./menu.css";
  import { clampMenuPosition, menuItems, navigateMenu } from "./menu.js";

  let {
    children = undefined, content = undefined, class: className = "", open = $bindable(false),
    position = null, label = "Actions", onclose = () => {}, ...props
  } = $props();
  let point = $state({ x: 0, y: 0 });
  let location = $state({ x: 0, y: 0 });
  let placed = $state(false);
  let menuElement = $state();
  let returnFocus;

  function close() {
    open = false;
    onclose();
  }

  function onContextMenu(event) {
    // Keep Control-click native for existing consumers.
    if (event.ctrlKey) return;
    event.preventDefault();
    event.stopPropagation();
    point = { x: event.clientX, y: event.clientY };
    open = true;
  }

  $effect(() => {
    if (!open || !menuElement) return;
    const anchor = position ?? point;
    const element = menuElement;
    returnFocus = document.activeElement;
    placed = false;
    let cancelled = false;
    let focusFrame;
    const onScroll = (event) => { if (!element.contains(event.target)) close(); };
    window.addEventListener("scroll", onScroll, true);
    // Items transition their size after mount, so the first measurement is
    // short: keep the menu inside the viewport as it settles.
    const settle = new ResizeObserver(() => {
      if (!placed) return;
      location = clampMenuPosition(anchor.x, anchor.y, element.offsetWidth, element.offsetHeight, window.innerWidth, window.innerHeight);
    });
    settle.observe(element);
    tick().then(() => {
      if (cancelled) return;
      location = clampMenuPosition(anchor.x, anchor.y, element.offsetWidth, element.offsetHeight, window.innerWidth, window.innerHeight);
      placed = true;
      // Measure without inherited visibility:hidden: menu items transition
      // "all", which can leave their visibility hidden when focus is requested.
      focusFrame = requestAnimationFrame(() => {
        if (!cancelled) (menuItems(element)[0] ?? element).focus();
      });
    });
    return () => {
      cancelled = true;
      settle.disconnect();
      cancelAnimationFrame(focusFrame);
      window.removeEventListener("scroll", onScroll, true);
      if (element.contains(document.activeElement) || document.activeElement === document.body) {
        returnFocus?.focus?.();
      }
    };
  });

  setContext("context-menu", { get open() { return open; }, close });
</script>

<svelte:window
  onclick={(event) => { if (open && !menuElement?.contains(event.target)) close(); }}
  onresize={() => { if (open) close(); }}
/>

{#if children}
  <div class="context-menu-trigger {className}" oncontextmenu={onContextMenu} role="presentation" {...props}>
    {@render children()}
  </div>
{/if}
{#if open}
  <div
    bind:this={menuElement}
    class="std-menu-content context-menu-content m-0 no-rhythm"
    style:left="{location.x}px"
    style:top="{location.y}px"
    style:opacity={placed ? 1 : 0}
    style:pointer-events={placed ? "auto" : "none"}
    role="menu" aria-label={label} tabindex="-1"
    onkeydown={(event) => navigateMenu(event, menuElement, close)}
    oncontextmenu={(event) => event.preventDefault()}
  >
    {@render content?.()}
  </div>
{/if}

<style>
  .context-menu-trigger { display: contents; }
  .context-menu-content {
    position: fixed;
    z-index: var(--z-dropdown);
    min-width: var(--space-6);
    max-width: calc(100vw - var(--space));
    max-height: calc(100vh - var(--space));
    overflow-y: auto;
  }
  :global(.context-menu-content > *) { flex-shrink: 0; }
</style>

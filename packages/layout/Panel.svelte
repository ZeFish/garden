<script>
  /**
   * @component Panel
   * @description A sidebar or a dock (`.panel`): a floating pane of grouped rows that folds to a
   * rail or an icon, peeks under the pointer, and is a drawer on a small screen. The markup is
   * this file; the behaviour is `./panel.js` (bound by `use:panel`); the look is `./panel.css`
   * over the framework's `.panel` surface. A site written in Astro uses `Panel.astro`, which
   * renders this as an island.
   *
   * Slots are snippets: `brand`, `top`, `start`, `children` (the rows; the default is built from
   * `items`), `footer`, `end`, `service`.
   *
   * @example
   *   <Panel items={nav} brandLabel="My app" storageKey="my:nav" labels={{ expand: "Unfold menu" }}>
   *     {#snippet footer()}<a class="item" href="/help">Help</a>{/snippet}
   *   </Panel>
   *
   * @typedef {Object} NavItem
   * @property {string} title
   * @property {string} url
   * @property {number} [order]
   * @property {string} [group]
   * @property {string} [icon]
   * @property {string | number} [badge] a count shown on the right of the row
   * @property {string[]} [match] other path prefixes that belong to this entry
   * @property {boolean} [external]
   */
  import Icon from "@stnd/icon/Icon.svelte";
  import { panel, resolvePanel } from "./panel.js";
  import "./panel.css";

  /** @type {{
   *   items?: NavItem[],
   *   brandLabel?: string,
   *   brandHref?: string,
   *   currentPath?: string,
   *   storageKey?: string,
   *   id?: string,
   *   defaultFolded?: boolean,
   *   foldBelow?: number,
   *   position?: 'left' | 'right' | 'top-center' | 'bottom-center',
   *   side?: 'left' | 'right',
   *   collapse?: 'icon' | 'rail' | 'none',
   *   trigger?: 'auto' | 'custom' | 'none',
   *   layout?: 'float' | 'flow',
   *   icon?: string,
   *   shortcut?: string,
   *   width?: string,
   *   labels?: { nav?: string, open?: string, expand?: string, collapse?: string },
   *   class?: string,
   *   brand?: import('svelte').Snippet,
   *   top?: import('svelte').Snippet,
   *   start?: import('svelte').Snippet,
   *   children?: import('svelte').Snippet,
   *   footer?: import('svelte').Snippet,
   *   end?: import('svelte').Snippet,
   *   service?: import('svelte').Snippet,
   * }} */
  let {
    items = [],
    brandLabel = "Standard",
    brandHref = "/",
    currentPath,
    storageKey: userStorageKey,
    id,
    defaultFolded = true,
    foldBelow = 0,
    position: positionProp,
    side,
    collapse: collapseProp,
    trigger: triggerProp,
    layout: layoutProp,
    icon: iconProp,
    shortcut,
    width,
    labels: labelOverrides,
    class: className = "",
    brand,
    top,
    start,
    children,
    footer,
    end,
    service,
  } = $props();

  // The defaults (storage key, id, labels, what a dock or a flow panel implies) live in panel.js.
  const p = $derived(
    resolvePanel({
      position: positionProp,
      side,
      collapse: collapseProp,
      trigger: triggerProp,
      layout: layoutProp,
      icon: iconProp,
      shortcut,
      storageKey: userStorageKey,
      id,
      labels: labelOverrides,
    }),
  );

  // The server is told the path; the browser can read it.
  const path = $derived(
    ((currentPath ?? (typeof window !== "undefined" ? window.location.pathname : "/")) || "/").replace(/\/+$/, "") || "/",
  );

  /** @param {NavItem} item */
  function isCurrent(item) {
    const url = (item.url || "/").replace(/\/+$/, "") || "/";
    if (url === "/") return path === "/";
    return [url, ...(item.match ?? [])].some((prefix) => {
      const base = prefix.replace(/\/+$/, "");
      return path === base || path.startsWith(`${base}/`);
    });
  }

  // Groups keep the order of their first entry, so the modules' `order` decides both.
  const groups = $derived.by(() => {
    const sorted = [...items].sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
    /** @type {{ title: string, items: NavItem[] }[]} */
    const out = [];
    for (const item of sorted) {
      const title = item.group ?? "";
      let group = out.find((g) => g.title === title);
      if (!group) out.push((group = { title, items: [] }));
      group.items.push(item);
    }
    return out;
  });

  const dataSide = $derived(p.position === "right" ? "right" : "left");
  const hasBefore = $derived(Boolean(top || start) || !p.isHorizontal);
  const hasAfter = $derived(Boolean(footer || end));
</script>

{#if p.trigger === "auto"}
  <button
    type="button"
    class="item panel-open sb-open"
    data-panel-open={p.storageKey}
    data-sb-open={p.storageKey}
    data-position={p.position}
    data-side={dataSide}
    data-collapse={p.collapse}
    aria-label={p.labels.open}
    aria-controls={p.panelId}
    title="{p.labels.expand} ( {p.shortcutKey} )"
  >
    <Icon icon={p.icon} width="1.25em" height="1.25em" />
  </button>
{/if}
<div class="panel-scrim sb-scrim" data-panel-scrim={p.storageKey} data-sb-scrim={p.storageKey} hidden></div>

<aside
  id={p.panelId}
  class={["panel stnd-sidebar", className]}
  aria-label={p.labels.nav}
  data-label-expand={p.labels.expand}
  data-label-collapse={p.labels.collapse}
  data-panel
  data-stnd-panel
  data-stnd-sidebar
  data-storage-key={p.storageKey}
  data-default-folded={String(defaultFolded)}
  data-fold-below={foldBelow || undefined}
  data-position={p.position}
  data-side={dataSide}
  data-collapse={p.collapse}
  data-layout={p.layout}
  data-shortcut={p.shortcutKey}
  style={width ? `--panel-width: ${width}; --sb-width: ${width};` : undefined}
  use:panel
>
  <div class="panel-head sb-head">
    {#if brand}
      {@render brand()}
    {:else}
      <a class="item panel-brand sb-brand" href={brandHref} title={brandLabel} aria-label={brandLabel}>
        <span class="panel-full sb-full font-bold">{brandLabel}</span>
        <span class="panel-mark sb-mark" aria-hidden="true">
          <Icon icon="ph:app-window" width="1.25em" height="1.25em" />
        </span>
      </a>
    {/if}
    {#if p.collapse !== "none"}
      <button
        type="button"
        class="item panel-toggle sb-toggle"
        data-panel-toggle
        data-sb-toggle
        aria-expanded="true"
        aria-controls={p.panelId}
        aria-label={p.labels.collapse}
        title="{p.labels.collapse} ( {p.shortcutKey} )"
      >
        <Icon icon={p.icon} width="1.25em" height="1.25em" />
      </button>
    {/if}
  </div>

  {@render top?.()}
  {@render start?.()}

  {#if hasBefore}<hr class="divider" />{/if}

  <div class="panel-scroll sb-scroll">
    {#if children}
      {@render children()}
    {:else}
      {#each groups as group (group.title)}
        <section class="panel-group-block sb-group-block">
          {#if group.title}<h2 class="panel-group sb-group">{group.title}</h2>{/if}
          <ul class="list no-rhythm">
            {#each group.items as item (item.url)}
              <li>
                <a
                  class="item"
                  href={item.url}
                  title={item.title}
                  aria-current={isCurrent(item) ? "page" : undefined}
                  target={item.external ? "_blank" : undefined}
                  rel={item.external ? "noopener noreferrer" : undefined}
                >
                  {#if item.icon}<Icon icon={item.icon} width="1.25em" height="1.25em" />{/if}
                  <span class="panel-label sb-label">{item.title}</span>
                  {#if item.badge !== undefined}<span class="panel-count sb-count">{item.badge}</span>{/if}
                </a>
              </li>
            {/each}
          </ul>
        </section>
      {/each}
    {/if}
  </div>

  {#if hasAfter}<hr class="divider" />{/if}

  {@render footer?.()}
  {@render end?.()}

  {@render service?.()}
</aside>

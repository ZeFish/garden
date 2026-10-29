<script>
  /**
   * @component Tabs
   * @description A row of tabs and the panel of the one that is selected. The selection is `value`
   * (bind it to read or set it). Arrow keys move between the tabs, Home and End jump to the ends, and
   * a tab is selected as soon as it is focused. Only the selected panel is rendered.
   *
   * Slots are snippets: `panel` is given the selected tab and renders its content; `end` sits at the
   * far end of the row (a count, an action).
   *
   * @property {{ id: string, label: string, icon?: string, disabled?: boolean }[]} tabs
   * @property {string} [value] - The id of the selected tab (bindable). Defaults to the first enabled tab.
   * @property {string} [label] - What the row of tabs is for, said to screen readers.
   * @property {string} [class]
   * @property {import('svelte').Snippet<[{ id: string, label: string }]>} [panel]
   * @property {import('svelte').Snippet} [end]
   *
   * @example svelte
   * <Tabs tabs={[{ id: "today", label: "Today" }, { id: "history", label: "History" }]} bind:value label="Period">
   *   {#snippet panel(tab)}
   *     {#if tab.id === "today"}<Today />{:else}<History />{/if}
   *   {/snippet}
   * </Tabs>
   */
  import Icon from "@stnd/icon/Icon.svelte";

  let { tabs = [], value = $bindable(), label, class: className = "", panel, end } = $props();

  const uid = $props.id();
  const enabled = $derived(tabs.filter((t) => !t.disabled));
  const selected = $derived(tabs.find((t) => t.id === value && !t.disabled) ?? enabled[0]);

  /** @type {HTMLElement | undefined} */
  let list = $state();

  function select(id) {
    value = id;
  }

  /** @param {KeyboardEvent} event */
  function onkeydown(event) {
    const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    let next;
    if (event.key in keys) {
      const at = enabled.findIndex((t) => t.id === selected?.id);
      next = enabled[(at + keys[event.key] + enabled.length) % enabled.length];
    } else if (event.key === "Home") next = enabled[0];
    else if (event.key === "End") next = enabled[enabled.length - 1];
    if (!next) return;
    event.preventDefault();
    select(next.id);
    list?.querySelector(`[data-tab="${CSS.escape(next.id)}"]`)?.focus();
  }
</script>

<div class={["tabs", className]}>
  <div class="tab-bar">
    <!-- svelte-ignore a11y_interactive_supports_focus (the tabs inside are the focus targets; the list only routes their arrow keys) -->
    <div class="tab-list" role="tablist" aria-label={label} bind:this={list} {onkeydown}>
      {#each tabs as tab (tab.id)}
        <button
          type="button"
          role="tab"
          id="{uid}-tab-{tab.id}"
          data-tab={tab.id}
          aria-selected={selected?.id === tab.id}
          aria-controls="{uid}-panel-{tab.id}"
          tabindex={selected?.id === tab.id ? 0 : -1}
          disabled={tab.disabled}
          onclick={() => select(tab.id)}
        >
          {#if tab.icon}<Icon icon={tab.icon} width="1.1em" height="1.1em" />{/if}
          {tab.label}
        </button>
      {/each}
    </div>
    {@render end?.()}
  </div>

  {#if selected}
    <div class="tab-panel" role="tabpanel" id="{uid}-panel-{selected.id}" aria-labelledby="{uid}-tab-{selected.id}" tabindex="0">
      {@render panel?.(selected)}
    </div>
  {/if}
</div>

<style>
  .tab-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-d2);
    border-bottom: var(--stroke-width) solid var(--color-border);
  }
  .tab-list {
    display: flex;
    gap: var(--space-d3);
    min-width: 0;
    overflow-x: auto;
    scrollbar-width: none;
  }
  [role="tab"] {
    display: inline-flex;
    align-items: center;
    gap: var(--space-d4);
    padding: var(--space-d3) var(--space-d2);
    margin-bottom: calc(var(--stroke-width) * -1);
    border: 0;
    border-bottom: calc(var(--stroke-width) * 2) solid transparent;
    background: none;
    color: var(--color-subtle);
    font: inherit;
    white-space: nowrap;
    cursor: pointer;
    transition: color var(--transition), border-color var(--transition);
  }
  [role="tab"]:hover:not(:disabled) {
    color: var(--color-foreground);
  }
  [role="tab"][aria-selected="true"] {
    color: var(--color-foreground);
    border-bottom-color: var(--color-accent);
    font-weight: var(--font-weight-bold);
  }
  [role="tab"]:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .tab-panel {
    padding-top: var(--space-d2);
  }
</style>

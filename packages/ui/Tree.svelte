<script module>
  /**
   * @typedef {Object} TreeNode
   * @property {string} id
   * @property {string} label
   * @property {string} [href] - A leaf that is a link.
   * @property {string} [icon]
   * @property {TreeNode[]} [children]
   */
</script>

<script>
  /**
   * @component Tree
   * @description A nested list that opens and closes by branch: a file tree, a table of contents, a
   * category menu. Built on native `<details>`, so it opens and closes without script and keeps working
   * with the keyboard (Tab, Enter, Space), like any list of links. `current` is the id of the node to mark with `aria-current` (its branches open).
   *
   * @property {TreeNode[]} nodes
   * @property {string} [current] - The id of the current node.
   * @property {string} [label] - What the tree is called for screen readers.
   * @property {(node: TreeNode) => void} [onselect] - Called when a node is chosen.
   *
   * @example svelte
   * <Tree label="Manual" current="panel" nodes={[{ id: "ui", label: "UI", children: [{ id: "panel", label: "Panel", href: "/panel" }] }]} />
   */
  import Icon from "@stnd/icon/Icon.svelte";

  let { nodes = [], current, label, onselect } = $props();

  /** The ids from the root down to `id`, or `[]` when it is not in the tree. */
  function trail(list, id, path = []) {
    for (const node of list) {
      if (node.id === id) return [...path, node.id];
      const found = node.children && trail(node.children, id, [...path, node.id]);
      if (found?.length) return found;
    }
    return [];
  }

  const openIds = $derived(new Set(current ? trail(nodes, current) : []));
</script>

{#snippet branch(list)}
  <ul class="no-bullet no-rhythm">
    {#each list as node (node.id)}
      <li>
        {#if node.children?.length}
          <details open={openIds.has(node.id)}>
            <summary>
              {#if node.icon}<Icon icon={node.icon} width="1.1em" height="1.1em" />{/if}
              {node.label}
            </summary>
            {@render branch(node.children)}
          </details>
        {:else}
          {#if node.href}
            <a href={node.href} aria-current={node.id === current ? "page" : undefined} onclick={() => onselect?.(node)}>
              {#if node.icon}<Icon icon={node.icon} width="1.1em" height="1.1em" />{/if}
              {node.label}
            </a>
          {:else}
            <button type="button" aria-current={node.id === current ? "page" : undefined} onclick={() => onselect?.(node)}>
              {#if node.icon}<Icon icon={node.icon} width="1.1em" height="1.1em" />{/if}
              {node.label}
            </button>
          {/if}
        {/if}
      </li>
    {/each}
  </ul>
{/snippet}

<nav class="tree" aria-label={label}>
  {@render branch(nodes)}
</nav>

<style>
  ul {
    margin: 0;
    padding: 0;
  }
  ul ul {
    padding-inline-start: var(--space-d2);
    margin-inline-start: var(--space-d3);
    border-inline-start: var(--stroke-width) solid var(--color-border);
  }
  summary,
  li > :is(a, button) {
    display: flex;
    align-items: center;
    gap: var(--space-d4);
    padding: var(--space-d4) var(--space-d3);
    border: 0;
    border-radius: var(--radius-sm);
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    text-decoration: none;
    cursor: pointer;
  }
  summary:hover,
  li > :is(a, button):hover {
    background: var(--color-surface-overlay);
  }
  [aria-current="page"] {
    color: var(--color-accent);
    font-weight: var(--font-weight-bold);
  }
</style>

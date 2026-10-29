<script>
  /**
   * @component Section
   * @description A collapsible group of the Workshop: the platform's own `<details>`, its
   * summary dressed as the framework's `.panel-group` micro-heading. It keeps no
   * state beyond remembering which sections were closed.
   *
   * @property {string} id - Identifies the section, to remember it open or closed.
   * @property {string} title - The heading.
   * @property {import('svelte').Snippet} children - The content.
   */
  import { getContext } from "svelte";

  let { id, title, children } = $props();
  const ws = getContext("workshop");
</script>

<details class="panel-group-block" open={ws.isSectionOpen(id)} ontoggle={(e) => ws.setSectionOpen(id, e.currentTarget.open)}>
  <summary class="panel-group">{title}</summary>
  <div class="workshop-group">
    {@render children()}
  </div>
</details>

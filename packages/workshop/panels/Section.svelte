<script>
  import { getContext } from "svelte";

  /**
   * A collapsible group: the platform's own <details>, its summary dressed as the
   * framework's `.panel-group` micro-heading. No state of its own beyond remembering
   * which ones were closed.
   */
  let { id, title, children } = $props();
  const ws = getContext("workshop");
</script>

<details class="panel-group-block" open={ws.isSectionOpen(id)} ontoggle={(e) => ws.setSectionOpen(id, e.currentTarget.open)}>
  <summary class="panel-group">{title}</summary>
  <div class="workshop-group">
    {@render children()}
  </div>
</details>

<script>
  import { getContext } from "svelte";
  import { slide } from "@stnd/ui/transitions.js";

  /** A collapsible group of fields; its open/closed state lives in the shared state. */
  let { id, title, children } = $props();
  const ws = getContext("workshop");
</script>

<section class="panel-group-block workshop-section">
  <button
    class="panel-group workshop-section-head"
    aria-expanded={ws.isSectionOpen(id)}
    onclick={() => ws.toggleSection(id)}
  >
    <span class="workshop-section-arrow" class:open={ws.isSectionOpen(id)}>▶</span>
    <span class="workshop-section-title">{title}</span>
  </button>
  {#if ws.isSectionOpen(id)}
    <div class="workshop-section-body" transition:slide>
      {@render children()}
    </div>
  {/if}
</section>

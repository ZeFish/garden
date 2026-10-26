<script>
  import { getContext } from "svelte";
  import Section from "./Section.svelte";
  const ws = getContext("workshop");
</script>

<Section id="debug" title="Debug">
  <label class="workshop-toggle" for="workshop-debug-overlays">
    <input
      id="workshop-debug-overlays"
      type="checkbox"
      checked={ws.debug}
      onchange={(e) => ws.setDebug(e.target.checked)}
    />
    <span>Debug Overlays</span>
    <kbd>⇧⌘D</kbd>
  </label>
  <div class="workshop-field mt-half">
    <button
      class="small secondary w-full"
      onclick={async () => {
        await ws.resetPreferences();
        window.toast?.("Preferences cleared", "info");
      }}
    >
      Clear Preferences
    </button>
  </div>
</Section>

<Section id="links" title="Links">
  <ul class="list no-rhythm">
    <li>
      <a
        href="https://stnd.build/playground"
        target="_blank"
        rel="noopener"
        class="item"
      >
        ↗ Playground
      </a>
    </li>
    <li>
      <a
        href="https://stnd.build"
        target="_blank"
        rel="noopener"
        class="item"
      >
        ↗ Manual
      </a>
    </li>
    <li>
      <a
        href="https://stnd.build/icons"
        target="_blank"
        rel="noopener"
        class="item"
      >
        ↗ Icons
      </a>
    </li>
  </ul>
</Section>

<!--
  FontComboBox - A combo box for font selection with Google Fonts support
  Allows users to select from popular fonts or type any Google Font name
-->
<script>
  import { modules as loadedModules } from "virtual:stnd/modules-metadata";

  // Build font list dynamically from loaded font modules
  const moduleFonts = loadedModules
    .filter((m) => m.meta?.type === "font")
    .map((m) => ({ name: m.meta.label, category: "Loaded" }))
    .sort((a, b) => a.name.localeCompare(b.name));

  let {
    id = "",
    label = "Font",
    value = "",
    placeholder = "Type or select a font...",
    popularFonts = moduleFonts.length > 0
      ? moduleFonts
      : [
          // Fallback when no font modules are loaded
          { name: "Inter", category: "Sans" },
          { name: "Instrument Sans", category: "Sans" },
          { name: "Work Sans", category: "Sans" },
          { name: "Roboto", category: "Sans" },
          { name: "Open Sans", category: "Sans" },
          { name: "Lora", category: "Serif" },
          { name: "Playfair Display", category: "Serif" },
          { name: "EB Garamond", category: "Serif" },
          { name: "Merriweather", category: "Serif" },
          { name: "Crimson Text", category: "Serif" },
          { name: "IBM Plex Mono", category: "Mono" },
          { name: "Space Mono", category: "Mono" },
          { name: "JetBrains Mono", category: "Mono" },
          { name: "Fira Code", category: "Mono" },
        ],
  } = $props();

  let isOpen = $state(false);
  let searchQuery = $state("");
  let highlightedIndex = $state(-1);
  let inputElement = $state(null);
  let containerElement = $state(null);
  let isMouseDownOnOption = $state(false);

  // Allow external code (e.g. Writer toolbar init) to set the value after mount
  $effect(() => {
    if (!containerElement) return;
    function handleSetValue(e) {
      const incoming = e.detail?.value;
      if (incoming) value = incoming;
    }
    containerElement.addEventListener("setvalue", handleSetValue);
    // Also check data-initial-value attribute set before mount
    const initial = containerElement.getAttribute("data-initial-value");
    if (initial && !value) value = initial;
    return () => containerElement.removeEventListener("setvalue", handleSetValue);
  });

  // Filter fonts based on search query
  let filteredFonts = $derived(
    searchQuery.trim() === ""
      ? popularFonts
      : popularFonts.filter((font) =>
          font.name.toLowerCase().includes(searchQuery.toLowerCase()),
        ),
  );

  // Group fonts by category
  let groupedFonts = $derived(
    filteredFonts.reduce((groups, font) => {
      if (!groups[font.category]) {
        groups[font.category] = [];
      }
      groups[font.category].push(font);
      return groups;
    }, {}),
  );

  function selectFont(fontName) {
    value = fontName;
    searchQuery = "";
    isOpen = false;
    highlightedIndex = -1;

    // Dispatch custom event for the parent to listen
    if (containerElement) {
      containerElement.dispatchEvent(
        new CustomEvent("fontchange", {
          detail: { value: fontName },
          bubbles: true,
        }),
      );
    }
  }

  function handleKeydown(e) {
    if (e.key === "Enter") {
      e.preventDefault();
      // If there's a highlighted item, select it; otherwise use the search query
      if (highlightedIndex >= 0 && highlightedIndex < filteredFonts.length) {
        selectFont(filteredFonts[highlightedIndex].name);
      } else if (searchQuery.trim()) {
        // User typed a custom font name
        selectFont(searchQuery.trim());
      }
    } else if (e.key === "Escape") {
      isOpen = false;
      searchQuery = "";
      highlightedIndex = -1;
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!isOpen) {
        isOpen = true;
      }
      highlightedIndex = Math.min(
        highlightedIndex + 1,
        filteredFonts.length - 1,
      );
      // Update search query to show highlighted font for visual feedback
      if (highlightedIndex >= 0 && highlightedIndex < filteredFonts.length) {
        searchQuery = filteredFonts[highlightedIndex].name;
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      highlightedIndex = Math.max(highlightedIndex - 1, -1);
      // Update search query to show highlighted font for visual feedback
      if (highlightedIndex >= 0 && highlightedIndex < filteredFonts.length) {
        searchQuery = filteredFonts[highlightedIndex].name;
      } else {
        searchQuery = "";
      }
    }
  }

  function handleInput() {
    isOpen = true;
    highlightedIndex = -1;
  }

  function handleFocus() {
    isOpen = true;
  }

  function handleBlur(e) {
    // Don't close if user is clicking on an option
    if (isMouseDownOnOption) {
      return;
    }
    // Close if focus moves outside the component
    if (!containerElement?.contains(document.activeElement)) {
      isOpen = false;
      searchQuery = "";
      highlightedIndex = -1;
    }
  }

  function handleOptionMouseDown() {
    isMouseDownOnOption = true;
  }

  function handleOptionMouseUp() {
    // Reset after a short delay to ensure click event fires first
    setTimeout(() => {
      isMouseDownOnOption = false;
    }, 0);
  }

  // Display value: show the current value or placeholder
  let displayValue = $derived(value || "");
</script>

<div class="font-combobox" bind:this={containerElement} {id}>
  {#if label}
    <label class="combobox-label" for="{id}-input">{label}</label>
  {/if}

  <div class="combobox-container">
    <input
      type="text"
      id="{id}-input"
      class="combobox-input"
      bind:this={inputElement}
      bind:value={searchQuery}
      {placeholder}
      autocomplete="off"
      autocorrect="off"
      spellcheck="false"
      role="combobox"
      aria-autocomplete="list"
      aria-expanded={isOpen}
      aria-controls="{id}-listbox"
      oninput={handleInput}
      onfocus={handleFocus}
      onblur={handleBlur}
      onkeydown={handleKeydown}
    />

    {#if !searchQuery && displayValue}
      <div class="current-value">{displayValue}</div>
    {/if}

    {#if isOpen && (filteredFonts.length > 0 || searchQuery.trim())}
      <div class="combobox-dropdown" id="{id}-listbox" role="listbox">
        {#if searchQuery.trim() && !filteredFonts.some((f) => f.name.toLowerCase() === searchQuery.toLowerCase())}
          <div
            class="combobox-option combobox-option-custom"
            role="option"
            tabindex="0"
            aria-selected={false}
            onmousedown={handleOptionMouseDown}
            onmouseup={handleOptionMouseUp}
            onclick={() => selectFont(searchQuery.trim())}
            onkeydown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                selectFont(searchQuery.trim());
              }
            }}
          >
            <span class="option-custom-label">Use custom:</span>
            <strong>{searchQuery.trim()}</strong>
          </div>
          <div class="combobox-divider"></div>
        {/if}

        {#each Object.entries(groupedFonts) as [category, fonts]}
          <div class="combobox-group">
            <div class="combobox-group-label">{category}</div>
            {#each fonts as font}
              <div
                class="combobox-option"
                class:highlighted={highlightedIndex ===
                  filteredFonts.indexOf(font)}
                role="option"
                tabindex="0"
                aria-selected={highlightedIndex === filteredFonts.indexOf(font)}
                style="font-family: '{font.name}', sans-serif;"
                onmousedown={handleOptionMouseDown}
                onmouseup={handleOptionMouseUp}
                onclick={() => selectFont(font.name)}
                onkeydown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    selectFont(font.name);
                  }
                }}
              >
                {font.name}
              </div>
            {/each}
          </div>
        {/each}

        {#if filteredFonts.length === 0 && !searchQuery.trim()}
          <div class="combobox-empty">No fonts found</div>
        {/if}
      </div>
    {/if}
  </div>
</div>

<style>
  .font-combobox {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--space-d3);
  }

  .combobox-label {
    font-family: var(--font-monospace, monospace);
    font-size: var(--size-2xs);
    text-transform: uppercase;
    color: var(--color-foreground, currentColor);
    font-weight: var(--font-weigt-bold, bold);
  }

  .combobox-container {
    position: relative;
  }

  .combobox-input {
    width: 100%;
    max-width: var(--space-4);
    background: transparent;
    border: none;
    padding: 0;
    backdrop-filter: none;
    color: var(--color-foreground, currentColor);
    font-family: var(--font-monospace, monospace);
    font-size: var(--size-2xs);
    cursor: pointer;
    outline: none;
    text-align: left;
  }

  .combobox-input::placeholder {
    color: var(--color-subtle);
    opacity: 0.6;
  }

  .current-value {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    pointer-events: none;
    color: var(--color-foreground, currentColor);
    font-family: var(--font-monospace, monospace);
    font-size: var(--size-2xs);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
  }

  .combobox-dropdown {
    position: absolute;
    top: calc(100% + var(--space-d2));
    left: 50%;
    transform: translateX(-50%);
    min-width: 200px;
    max-width: 300px;
    max-height: 300px;
    overflow-y: auto;
    background: var(--color-background, white);
    border: var(--border);
    border-radius: var(--radius);
    box-shadow: var(--shadow-lg);
    z-index: 1000;
    padding: var(--space-d3);
  }

  .combobox-group {
    margin: var(--space-d2) 0;
  }
  .combobox-group + .combobox-group {
    margin-top: var(--space-d2);
  }

  .combobox-group-label {
    font-family: var(--font-monospace, monospace);
    font-size: var(--size-3xs);
    text-transform: uppercase;
    color: var(--color-subtle);
    font-weight: bold;
    padding: var(--space-d3) var(--space-d2);
    letter-spacing: 0.05em;
  }

  .combobox-option {
    padding: var(--space-d2);
    cursor: pointer;
    border-radius: var(--radius);
    transition: background var(--transition);
    font-size: var(--size-xs);
  }

  .combobox-option:hover,
  .combobox-option.highlighted {
    background: var(--color-background-hover);
  }

  .combobox-option-custom {
    display: flex;
    align-items: center;
    gap: var(--space-d2, 0.5rem);
    background: color-mix(
      in srgb,
      var(--color-background) 95%,
      var(--color-accent)
    );
  }

  .option-custom-label {
    font-size: var(--size-xs);
    color: var(--color-subtle);
  }

  .combobox-divider {
    height: var(--stroke-width);
    background: var(--color-secondary);
    margin: var(--space-d3) 0;
  }

  .combobox-empty {
    padding: var(--space, 1rem);
    text-align: center;
    color: var(--color-subtle);
    font-size: var(--scale-d3, 0.875rem);
  }

  /* Scrollbar styling */
  .combobox-dropdown {
    scrollbar-width: thin;
    scrollbar-color: var(--color-secondary) transparent;
  }

  .combobox-dropdown::-webkit-scrollbar {
    width: 6px;
  }

  .combobox-dropdown::-webkit-scrollbar-track {
    background: transparent;
  }

  .combobox-dropdown::-webkit-scrollbar-thumb {
    background: var(--color-secondary);
    border-radius: 3px;
  }

  .combobox-dropdown::-webkit-scrollbar-thumb:hover {
    background: var(--color-subtle);
  }
</style>

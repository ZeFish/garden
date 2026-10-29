<script>
  import { setContext } from "svelte";
  import "./menu.css";

  /**
   * @component Combobox
   * @description Searchable select — type to filter `options`, or type a
   * value not in the list when `allowCustom` is set.
   */

  /**
   * @typedef {Object} ComboboxOption
   * @property {string} label - Text shown in the list.
   * @property {string} value - Value stored when this option is selected.
   */

  /**
   * @typedef {Object} ComboboxProps
   * @property {ComboboxOption[]} options - The list to search/select from.
   * @property {string} [value] - Bindable selected value.
   * @property {string} [placeholder] - Placeholder before a value is selected.
   * @property {string} [searchPlaceholder] - Placeholder inside the search input.
   * @property {string} [emptyText] - Shown when no option matches the search.
   * @property {boolean} [allowCustom] - Accept a typed value not present in `options`.
   * @property {string} [class] - Extra class(es) for the trigger.
   * @property {string} [name] - Name for an associated hidden form input.
   * @property {string} [id] - ID for the trigger button.
   */

  /** @type {ComboboxProps} */
  let {
    options = [],
    value = $bindable(""),
    placeholder = "Select an option...",
    searchPlaceholder = "Search...",
    emptyText = "No results found.",
    allowCustom = false,
    class: className = "",
    name = "",
    id = "",
    // Preview-related options (optional)
    preview = false,
    previewOnHover = true,
    previewOnSelect = true,
    // Optional callback: parent can pass a function to load a font (e.g. loadGoogleFont)
    loadFont = null,
    // Debounce delay (ms) before invoking preview loader on hover
    previewDebounce = 100,
    onchange = null,
    onpreview = null,
    ...props
  } = $props();

  // Unique per instance: two comboboxes on a page must not point their aria-controls at each other.
  const uid = $props.id();
  const listboxId = `${uid}-listbox`;

  let open = $state(false);
  let searchQuery = $state("");
  let containerElement = $state();
  let inputElement = $state();

  // Preview helpers (font previewing / lazy loading)
  let _previewTimer = null;

  function cancelPreview() {
    if (_previewTimer) {
      clearTimeout(_previewTimer);
      _previewTimer = null;
    }
  }

  function triggerPreview(optValue) {
    if (!preview) return;
    // call provided loader callback if available
    try {
      if (typeof loadFont === "function") {
        loadFont(optValue);
      }
    } catch (err) {
      // swallow loader errors
    }
    const event = new CustomEvent("preview", {
      detail: { value: optValue },
      bubbles: true,
    });
    if (typeof onpreview === "function") {
      onpreview(event);
    }
    // Dispatch a DOM-level preview event for parents to listen if desired
    if (containerElement) {
      containerElement.dispatchEvent(event);
    }
  }

  function schedulePreview(optValue) {
    cancelPreview();
    if (!preview || !previewOnHover) return;
    _previewTimer = setTimeout(() => {
      triggerPreview(optValue);
      _previewTimer = null;
    }, previewDebounce);
  }

  let filteredOptions = $derived.by(() => {
    let filtered = options.filter((opt) =>
      opt.label.toLowerCase().includes(searchQuery.toLowerCase()),
    );
    if (
      allowCustom &&
      searchQuery.trim() &&
      !options.some(
        (opt) =>
          opt.value.toLowerCase() === searchQuery.trim().toLowerCase() ||
          opt.label.toLowerCase() === searchQuery.trim().toLowerCase(),
      )
    ) {
      filtered.push({
        value: searchQuery.trim(),
        label: `Ajouter "${searchQuery.trim()}"`,
        isCustom: true,
      });
    }
    return filtered;
  });

  let selectedOption = $derived(
    options.find((opt) => opt.value === value) ||
      (allowCustom && value ? { label: value, value } : undefined),
  );

  $effect(() => {
    if (!containerElement) return;
    function handleSetValue(e) {
      const incoming = e.detail?.value;
      if (incoming) value = incoming;
    }
    containerElement.addEventListener("setvalue", handleSetValue);
    const initial = containerElement.getAttribute("data-initial-value");
    if (initial && !value) value = initial;
    return () =>
      containerElement.removeEventListener("setvalue", handleSetValue);
  });

  function toggle() {
    open = !open;
    if (open) {
      searchQuery = "";
      setTimeout(() => inputElement?.focus(), 10);
    }
  }

  function close(restorePreview = true) {
    if (open && restorePreview && preview) {
      cancelPreview();
      const event = new CustomEvent("preview", {
        detail: { value: null },
        bubbles: true,
      });
      if (typeof onpreview === "function") {
        onpreview(event);
      }
      if (containerElement) {
        containerElement.dispatchEvent(event);
      }
    }
    open = false;
  }

  function selectOption(optValue) {
    value = optValue;
    // Trigger preview-on-select if enabled
    if (preview && previewOnSelect) {
      try {
        if (typeof loadFont === "function") {
          loadFont(optValue);
        }
      } catch (err) {
        // ignore
      }
      const previewEvent = new CustomEvent("preview", {
        detail: { value: optValue },
        bubbles: true,
      });
      if (typeof onpreview === "function") {
        onpreview(previewEvent);
      }
      if (containerElement) {
        containerElement.dispatchEvent(previewEvent);
      }
    }

    close(false);
    cancelPreview();

    const changeEvent = new CustomEvent("change", {
      detail: { value: optValue },
      bubbles: true,
    });
    if (typeof onchange === "function") {
      onchange(changeEvent);
    }
    if (containerElement) {
      containerElement.dispatchEvent(changeEvent);
    }
  }

  function handleWindowClick(e) {
    if (open && containerElement && !containerElement.contains(e.target)) {
      close(true);
    }
  }

  function handleKeydown(e) {
    if (!open) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggle();
      }
      return;
    }

    if (e.key === "Escape") {
      close(true);
    } else if (
      e.key === "Enter" &&
      allowCustom &&
      searchQuery.trim() &&
      filteredOptions.length > 0 &&
      filteredOptions[0].isCustom
    ) {
      e.preventDefault();
      selectOption(searchQuery.trim());
    }
  }
</script>

<svelte:window onclick={handleWindowClick} />

<div
  bind:this={containerElement}
  class="std-combobox {className}"
  {id}
  onkeydown={handleKeydown}
  {...props}
>
  <button
    type="button"
    class="std-combobox-trigger"
    aria-haspopup="listbox"
    aria-expanded={open}
    aria-controls={listboxId}
    onclick={toggle}
  >
    <span
      class="truncate"
      class:muted={!selectedOption}
      style={preview && selectedOption
        ? `font-family: ${JSON.stringify(selectedOption.value)}, var(--font-interface);`
        : undefined}
    >
      {selectedOption ? selectedOption.label : placeholder}
    </span>

    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      class="icon chevron-icon"
    >
      <path d="m7 15 5 5 5-5"></path>
      <path d="m7 9 5-5 5 5"></path>
    </svg>
  </button>

  {#if open}
    <div
      class="std-menu-content std-combobox-popover"
      role="dialog"
      aria-label="Options"
    >
      <header>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="1em"
          height="1em"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="icon search-icon"
        >
          <circle cx="11" cy="11" r="8"></circle>
          <path d="m21 21-4.3-4.3"></path>
        </svg>
        <input
          bind:this={inputElement}
          bind:value={searchQuery}
          type="text"
          placeholder={searchPlaceholder}
          autocomplete="off"
          autocorrect="off"
          spellcheck="false"
          aria-autocomplete="list"
          role="combobox"
          aria-expanded="true"
          aria-controls={listboxId}
        />
      </header>

      <div
        id={listboxId}
        class="std-combobox-listbox"
        role="listbox"
        tabindex="-1"
        onmouseleave={() => {
          cancelPreview();
          if (preview) {
            const event = new CustomEvent("preview", {
              detail: { value: null },
              bubbles: true,
            });
            if (typeof onpreview === "function") onpreview(event);
            if (containerElement) containerElement.dispatchEvent(event);
          }
        }}
      >
        {#if filteredOptions.length === 0}
          <div class="std-combobox-empty">{emptyText}</div>
        {:else}
          {#each filteredOptions as opt (opt.value)}
            <button
              type="button"
              class="std-menu-item std-combobox-option"
              class:selected={value === opt.value}
              role="option"
              aria-selected={value === opt.value}
              onmouseenter={() => schedulePreview(opt.value)}
              onmouseleave={cancelPreview}
              onclick={() => selectOption(opt.value)}
            >
              <span
                class="item-label truncate"
                style={preview && !opt.isCustom
                  ? `font-family: ${JSON.stringify(opt.value)}, var(--font-interface);`
                  : undefined}>{opt.label}</span
              >
              {#if value === opt.value}
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="1em"
                  height="1em"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="item-icon check-icon"
                >
                  <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
              {/if}
            </button>
          {/each}
        {/if}
      </div>
    </div>
  {/if}
  {#if name}
    <input type="hidden" {name} {value} />
  {/if}
</div>

<style>
  .std-combobox {
    position: relative;
    display: inline-block;
    font-family: var(--font-interface);
    text-box-trim: none;
  }

  .std-combobox-trigger {
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: calc(var(--trim) * 0.5) var(--trim);
    background: var(--color-surface-sunken);
    font-weight: var(--font-weight);

    text-box-trim: trim;

    border: none;
    border-radius: var(--radius-sm);
    color: var(--color-muted);
    cursor: pointer;
    text-align: left;
    outline: none;
    transition: all var(--transition-fast);
    box-shadow: var(--shadow);
    text-shadow: none !important;

    & * {display: inline-flex;}
  }

  .std-combobox-trigger:hover,
  .std-combobox-trigger:focus {
    border-color: var(--color-subtle);
    background: var(--color-surface-overlay);
    color: var(--color-foreground);
  }

  .std-combobox-trigger .truncate {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .std-combobox-trigger .muted {
    color: var(--color-muted);
  }

  .std-combobox-popover {
    position: absolute;
    top: 100%;
    left: 0;
    margin-top: var(--space-d2);
    min-width: 100%;
    width: max-content;
    max-width: 300px;
    overflow-y: auto;
    background: var(--color-surface-overlay);
  }

  header {
    display: flex;
    align-items: center;
    padding: 0 var(--trim);
    margin-bottom: var(--space-d4);
    border-bottom: var(--border);
  }

  header .search-icon {
    color: var(--color-muted);
    flex-shrink: 0;
  }

  header input {
    width: 100%;
    background: transparent;
    border: none;
    outline: none;
    font-family: inherit;
    font-size: var(--scale-d2);
    box-shadow: none;
  }

  header input::placeholder {
    color: var(--color-muted);
  }

  .std-combobox-listbox {
    max-height: 250px;

    display: flex;
    flex-direction: column;
    gap: var(--trim);
    overflow-y: auto;
    padding: var(--trim);
  }

  .std-combobox-option {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: var(--leading) var(--trim);
    & * {
      display: inline-flex;
    }
  }

  .std-combobox-option .truncate {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .std-combobox-empty {
    text-align: center;
    color: var(--color-subtle);
    font-size: var(--scale-d2);
    padding: var(--space-d2);
  }

  .std-combobox-option.selected {
    background: var(--color-surface-sunken);
  }

  .icon {
    opacity: 1;
    color:var(--color-subtle);
    flex-shrink: 0;
  }

  .check-icon {
    opacity: 1;
    color: var(--color-foreground);
  }
</style>

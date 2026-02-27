<script>
  import { setContext } from "svelte";

  /**
   * @typedef {Object} ComboboxOption
   * @property {string} label
   * @property {string} value
   */

  /**
   * @typedef {Object} ComboboxProps
   * @property {ComboboxOption[]} options
   * @property {string} [value]
   * @property {string} [placeholder]
   * @property {string} [searchPlaceholder]
   * @property {string} [emptyText]
   * @property {string} [class]
   * @property {string} [name]
   */

  /** @type {ComboboxProps} */
  let {
    options = [],
    value = $bindable(""),
    placeholder = "Sélectionnez une option...",
    searchPlaceholder = "Rechercher...",
    emptyText = "Aucun résultat trouvé.",
    class: className = "",
    name = "",
    ...props
  } = $props();

  let open = $state(false);
  let searchQuery = $state("");
  let containerElement = $state();
  let inputElement = $state();

  let filteredOptions = $derived(
    options.filter((opt) =>
      opt.label.toLowerCase().includes(searchQuery.toLowerCase()),
    ),
  );

  let selectedOption = $derived(options.find((opt) => opt.value === value));

  function toggle() {
    open = !open;
    if (open) {
      searchQuery = "";
      setTimeout(() => inputElement?.focus(), 10);
    }
  }

  function close() {
    open = false;
  }

  function selectOption(optValue) {
    value = optValue;
    close();
  }

  function handleWindowClick(e) {
    if (open && containerElement && !containerElement.contains(e.target)) {
      close();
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
      close();
    }
  }
</script>

<svelte:window onclick={handleWindowClick} />

<div
  bind:this={containerElement}
  class="std-combobox {className}"
  onkeydown={handleKeydown}
  {...props}
>
  <button
    type="button"
    class="std-combobox-trigger"
    aria-haspopup="listbox"
    aria-expanded={open}
    aria-controls="combobox-listbox"
    onclick={toggle}
  >
    <span class="truncate" class:muted={!selectedOption}>
      {selectedOption ? selectedOption.label : placeholder}
    </span>

    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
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
    <div class="std-combobox-popover" role="dialog" aria-label="Options">
      <header class="std-combobox-header">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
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
          aria-controls="combobox-listbox"
        />
      </header>

      <div id="combobox-listbox" class="std-combobox-listbox" role="listbox">
        {#if filteredOptions.length === 0}
          <div class="std-combobox-empty">{emptyText}</div>
        {:else}
          {#each filteredOptions as opt (opt.value)}
            <button
              type="button"
              class="std-combobox-option"
              class:selected={value === opt.value}
              role="option"
              aria-selected={value === opt.value}
              onclick={() => selectOption(opt.value)}
            >
              <span class="truncate">{opt.label}</span>
              {#if value === opt.value}
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="icon check-icon"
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
  }

  .std-combobox-trigger {
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: var(--space-d4) var(--space-d2);
    background: transparent;
    font-weight: var(--font-weight);

    border: none;
    border-radius: var(--radius-sm);
    color: var(--color-muted);
    cursor: pointer;
    text-align: left;
    outline: none;
    transition: all var(--transition-fast);
    box-shadow: var(--shadow-raised);
  }

  .std-combobox-trigger:hover,
  .std-combobox-trigger:focus {
    border-color: var(--color-subtle);
    background: var(--color-background-hover);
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
    padding: var(--space-d4);
    margin-top: var(--space-d2);
    z-index: var(--z-dropdown);
    width: 100%;
    background: var(--surface-low);
    border: none;
    border-radius: var(--radius-sm);
    box-shadow: var(--shadow-raised), var(--shadow-glow);
    display: flex;
    flex-direction: column;
    animation: slide-in var(--transition-fast);
    overflow: hidden;
  }

  .std-combobox-header {
    display: flex;
    align-items: center;
    padding: 0 var(--space-d4) var(--space-d4);
    margin-bottom: var(--space-d4);
    border-bottom: var(--border);
  }

  .std-combobox-header .search-icon {
    color: var(--color-muted);
    flex-shrink: 0;
  }

  .std-combobox-header input {
    width: 100%;
    background: transparent;
    border: none;
    outline: none;
    font-family: inherit;
    font-size: var(--size-sm);
    box-shadow: none;
  }

  .std-combobox-header input::placeholder {
    color: var(--color-muted);
  }

  .std-combobox-listbox {
    max-height: 250px;

    display: flex;
    flex-direction: column;
    gap: 0;
  }

  .std-combobox-empty {
    text-align: center;
    color: var(--color-subtle);
    font-size: var(--size-sm);
    padding: var(--space-d2);
  }

  .std-combobox-option {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    background: transparent;
    border: none;
    cursor: pointer;
    box-shadow: none;

    border-radius: var(--radius-sm);
    gap: 0;
    padding: var(--space-d4);
    font-weight: var(--font-weight);
    font-size: var(--size-sm);
    font-family: var(--font-interface);
    user-select: none;
    transition: all var(--transition-fast);
    min-height: var(--space);
  }

  .std-combobox-option:hover,
  .std-combobox-option:focus {
    background: var(--surface-high);
    box-shadow: var(--shadow-raised);
    outline: none;
  }

  .std-combobox-option:active:not(.disabled) {
    background: var(--surface-lowest);
    box-shadow: var(--shadow-inset);
  }

  .std-combobox-option.selected {
    background: var(--color-surface-low);
  }

  .icon {
    opacity: 0.5;
    flex-shrink: 0;
  }

  .check-icon {
    opacity: 1;
  }

  @keyframes slide-in {
    from {
      opacity: 0;
      transform: scale(0.95) translateY(-5px);
    }
    to {
      opacity: 1;
      transform: scale(1) translateY(0);
    }
  }
</style>

<script>
  import Icon from "@stnd/icon/Icon.svelte";
  import DropdownItem from "@stnd/ui/DropdownItem.svelte";
  import DropdownSeparator from "@stnd/ui/DropdownSeparator.svelte";
  import { confirm } from "@stnd/ui/dialog.js";
  import { navigate } from "astro:transitions/client";

  /**
   * @typedef {Object} NoteActionsProps
   * @property {string} slug
   * @property {"public"|"private"|"unlisted"} visibility
   * @property {string} editUrl
   * @property {() => void} [onDeleted]
   * @property {(visibility: string) => void} [onVisibilityChanged]
   */

  /** @type {NoteActionsProps} */
  let { slug, visibility, editUrl, onDeleted, onVisibilityChanged } =
    $props();

  let open = $state(false);
  let showVisibilityMenu = $state(false);
  let triggerEl = $state();
  let menuEl = $state();

  function close() {
    open = false;
    showVisibilityMenu = false;
  }

  // A plain click opens the menu and never reaches the page's document-level
  // multi-select handler (Cmd/Ctrl-click). A modifier click does nothing here
  // and bubbles untouched, so the card gets selected exactly like anywhere else.
  function handleTriggerClick(e) {
    if (e.metaKey || e.ctrlKey) return;
    e.stopPropagation();
    open = !open;
    if (!open) showVisibilityMenu = false;
  }

  function handleWindowClick(e) {
    if (
      open &&
      menuEl &&
      !menuEl.contains(e.target) &&
      (!triggerEl || !triggerEl.contains(e.target))
    ) {
      close();
    }
  }

  function handleKeydown(e) {
    if (!open) return;
    if (e.key === "Escape") {
      close();
      triggerEl?.focus();
    }
  }

  function handleEdit() {
    close();
    navigate(editUrl);
  }

  async function handleVisibilityChange(next) {
    close();
    try {
      const { actions } = await import("astro:actions");
      const { error } = await actions.updateNote({ slug, visibility: next });
      if (error) throw new Error(error.message);
      onVisibilityChanged?.(next);
      window.toast?.(`Visibility set to ${next}`, "success");
    } catch (e) {
      window.toast?.(e.message || "Failed to update visibility", "error");
    }
  }

  async function handleDelete() {
    close();
    const confirmed = await confirm({
      title: "Delete note?",
      description: "This action cannot be undone.",
      confirmLabel: "Delete",
      intent: "danger",
    });
    if (!confirmed) return;
    try {
      const { actions } = await import("astro:actions");
      const { error } = await actions.deleteNote({ slug });
      if (error) throw new Error(error.message);
      onDeleted?.();
    } catch (e) {
      window.toast?.(e.message || "Failed to delete note", "error");
    }
  }
</script>

<svelte:window onclick={handleWindowClick} onkeydown={handleKeydown} />

<div class="note-actions">
  <button
    type="button"
    bind:this={triggerEl}
    class="note-actions__trigger"
    onclick={handleTriggerClick}
    aria-haspopup="menu"
    aria-expanded={open}
    aria-label="Note actions"
  >
    <Icon icon="ph:dots-three-vertical" width="1.1em" height="1.1em" />
  </button>

  {#if open}
    <div
      bind:this={menuEl}
      class="std-menu-content note-actions__menu"
      role="menu"
    >
      {#if showVisibilityMenu}
        <DropdownItem
          icon="ph:arrow-left"
          label="Back"
          onclick={(e) => {
            e.stopPropagation();
            showVisibilityMenu = false;
          }}
        />
        <DropdownSeparator />
        <DropdownItem
          label="Public"
          disabled={visibility === "public"}
          onclick={() => handleVisibilityChange("public")}
        />
        <DropdownItem
          label="Unlisted"
          disabled={visibility === "unlisted"}
          onclick={() => handleVisibilityChange("unlisted")}
        />
        <DropdownItem
          label="Private"
          disabled={visibility === "private"}
          onclick={() => handleVisibilityChange("private")}
        />
      {:else}
        <DropdownItem icon="ph:pencil-simple" label="Edit" onclick={handleEdit} />
        <DropdownItem
          icon="ph:eye"
          label="Change visibility"
          onclick={(e) => {
            e.stopPropagation();
            showVisibilityMenu = true;
          }}
        />
        <DropdownSeparator />
        <DropdownItem
          icon="ph:trash"
          label="Delete"
          destructive
          onclick={handleDelete}
        />
      {/if}
    </div>
  {/if}
</div>

<style>
  .note-actions {
    position: relative;
    display: inline-block;
  }

  .note-actions__trigger {
    /* Must sit above NoteCard.astro's .note-title a::after stretched-link
       overlay (z-index: var(--z-base)) or clicks land on the link instead of this button. */
    position: relative;
    z-index: calc(var(--z-base) + 1);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--space-d2);
    height: var(--space-d2);
    border: none;
    background: transparent;
    border-radius: var(--radius);
    color: var(--color-muted);
    cursor: pointer;
  }

  .note-actions__trigger:hover {
    background: var(--color-surface-overlay);
    color: var(--color-foreground);
  }

  .note-actions__menu {
    position: absolute;
    top: 100%;
    right: 0;
    margin-top: var(--space-d4);
    min-width: 10rem;
    z-index: calc(var(--z-base) + 2);
  }
</style>

<script>
  /**
   * THE COLOPHON
   * Note metadata view - displays word count, reading time, license, and typeface
   * Accessed via ::info command in the Compass
   */

  import Icon from "@landscape/stones/Icon.svelte";
  import { getCurrentSlug } from "@launcher/utils/urls.js";
  import { getReadingTime } from "@stnd/md/utils";
  import Loader from "@landscape/stones/Loader.svelte";

  // Props
  let { close, back } = $props();

  // State
  let loading = $state(true);
  let error = $state(null);
  let noteData = $state(null);
  let metadata = $state({
    wordCount: 0,
    readingTime: "",
    license: "All Rights Reserved",
    typeface: "International",
    theme: null,
    characterCount: 0,
    paragraphCount: 0,
  });

  // Theme/Temperament labels (from the Six Standards)
  const THEME_LABELS = {
    international: "International (Swiss)",
    technical: "Technical (Manual)",
    humanist: "Humanist (Classical)",
    editorial: "Editorial (Journalism)",
    academic: "Academic (Scholarly)",
    gallery: "Gallery (Visual)",
  };

  // Check if we're on a valid note page
  let isValidPage = $state(true);

  // Initialize metadata
  $effect(() => {
    async function loadNoteMetadata() {
      const slug = getCurrentSlug();

      if (!slug) {
        isValidPage = false;
        loading = false;
        return;
      }

      isValidPage = true;
      loading = true;
      error = null;

      try {
        // Fetch note data using Astro actions
        const { actions } = await import("astro:actions");
        const result = await actions.getNote({ slug });

        if (!result.data) {
          error = "Note not found or access denied";
          loading = false;
          return;
        }

        noteData = result.data;
        const content = noteData.content || "";

        // Calculate metadata
        const words = content.trim().split(/\s+/g);
        const wordCount = content.trim() ? words.length : 0;

        const paragraphs = content
          .split(/\n\s*\n/)
          .filter((p) => p.trim().length > 0);

        metadata = {
          wordCount,
          readingTime: getReadingTime(content),
          license: extractLicense(noteData),
          typeface: extractTypeface(noteData),
          theme: noteData.theme || "international",
          characterCount: content.length,
          paragraphCount: paragraphs.length,
        };

        loading = false;
      } catch (err) {
        console.error("Failed to load note metadata:", err);
        error = "Failed to load note metadata";
        loading = false;
      }
    }

    loadNoteMetadata();
  });

  /**
   * Extract license from note frontmatter or default
   */
  function extractLicense(note) {
    // Check frontmatter for license
    if (!note.frontmatter?.license) {
      return "All Rights Reserved";
    }

    // Common license abbreviations
    const licenses = {
      "cc-by": "CC BY 4.0",
      "cc-by-sa": "CC BY-SA 4.0",
      "cc-by-nc": "CC BY-NC 4.0",
      "cc-by-nc-sa": "CC BY-NC-SA 4.0",
      cc0: "CC0 (Public Domain)",
      mit: "MIT License",
      public: "Public Domain",
    };

    const licenseKey = note.frontmatter.license.toLowerCase();
    // Check if it's an abbreviation that needs mapping, otherwise return as-is
    return licenses[licenseKey] || note.frontmatter.license;
  }

  /**
   * Extract typeface/temperament from note
   */
  function extractTypeface(note) {
    const theme = (
      note.theme ||
      note.frontmatter?.theme ||
      "international"
    ).toLowerCase();
    return THEME_LABELS[theme] || "International (Swiss)";
  }
</script>

<div class="rhythm colophon-view">
  <!-- Header -->
  <div class="flex justify-between items-center mb border-b pb">
    <h2 class="mb-0">The Colophon</h2>
    <button class="ghost icon" onclick={close} aria-label="Close">
      <Icon icon="ph:x" />
    </button>
  </div>

  {#if loading}
    <!-- Loading State -->
    <div class="center-content py-3">
      <Loader />
    </div>
  {:else if !isValidPage}
    <!-- Empty State - No Note -->
    <div class="center-content py-3">
      <div class="center rhythm-compact">
        <div class="display warning">⚠️</div>
        <h3 class="mb-half">No Note Active</h3>
        <p class="muted small mb-0">
          Navigate to a note page to view its metadata.
        </p>
      </div>
    </div>
  {:else if error}
    <!-- Error State -->
    <div class="center-content py-3">
      <div class="center rhythm-compact">
        <div class="display error">❌</div>
        <h3 class="mb-half">Error</h3>
        <p class="muted small mb-0">{error}</p>
      </div>
    </div>
  {:else}
    <!-- Metadata Display -->
    <div class="metadata-grid">
      <!-- Word Count -->
      <div class="metadata-card">
        <div class="metadata-icon">
          <Icon icon="ph:text-aa" />
        </div>
        <div class="metadata-content">
          <div class="metadata-label">Word Count</div>
          <div class="metadata-value">
            {metadata.wordCount.toLocaleString()}
          </div>
        </div>
      </div>

      <!-- Reading Time -->
      <div class="metadata-card">
        <div class="metadata-icon">
          <Icon icon="ph:clock" />
        </div>
        <div class="metadata-content">
          <div class="metadata-label">Reading Time</div>
          <div class="metadata-value">{metadata.readingTime}</div>
        </div>
      </div>

      <!-- License -->
      <div class="metadata-card">
        <div class="metadata-icon">
          <Icon icon="ph:scales" />
        </div>
        <div class="metadata-content">
          <div class="metadata-label">License</div>
          <div class="metadata-value">{metadata.license}</div>
        </div>
      </div>

      <!-- Typeface/Temperament -->
      <div class="metadata-card">
        <div class="metadata-icon">
          <Icon icon="ph:text-t" />
        </div>
        <div class="metadata-content">
          <div class="metadata-label">Temperament</div>
          <div class="metadata-value">{metadata.typeface}</div>
        </div>
      </div>

      <!-- Character Count (Secondary Info) -->
      <div class="metadata-card secondary">
        <div class="metadata-icon">
          <Icon icon="ph:hash" />
        </div>
        <div class="metadata-content">
          <div class="metadata-label">Characters</div>
          <div class="metadata-value">
            {metadata.characterCount.toLocaleString()}
          </div>
        </div>
      </div>

      <!-- Paragraph Count (Secondary Info) -->
      <div class="metadata-card secondary">
        <div class="metadata-icon">
          <Icon icon="ph:paragraph" />
        </div>
        <div class="metadata-content">
          <div class="metadata-label">Paragraphs</div>
          <div class="metadata-value">{metadata.paragraphCount}</div>
        </div>
      </div>
    </div>

    <!-- Info Callout -->
    <div class="callout compact" data-callout="info">
      <div class="callout-content">
        <p class="micro mb-0">
          <strong>The Colophon</strong> is a typographic tradition dating back centuries.
          It contains production details about the work—in our case, the metadata
          that reveals the craft behind the note.
        </p>
      </div>
    </div>
  {/if}
</div>

<style>
  .colophon-view {
    font-family: var(--font-interface);
  }

  .metadata-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: var(--space);
    margin-bottom: var(--space);
  }

  .metadata-card {
    display: flex;
    align-items: flex-start;
    gap: var(--space-half);
    padding: var(--space);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
    transition: all 0.2s;
  }

  .metadata-card:hover {
    background: var(--color-surface-hover);
    border-color: var(--color-accent);
  }

  .metadata-card.secondary {
    opacity: 0.8;
  }

  .metadata-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    color: var(--color-accent);
    flex-shrink: 0;
    font-size: var(--scale-1);
  }

  .metadata-content {
    flex: 1;
    min-width: 0;
  }

  .metadata-label {
    font-size: var(--scale-d3);
    color: var(--color-muted);
    text-transform: uppercase;
    letter-spacing: 0.05em;
    margin-bottom: var(--trim);
    font-weight: var(--font-weight-bold);
  }

  .metadata-value {
    font-size: var(--scale-1);
    color: var(--color-foreground);
    font-weight: var(--font-weight-bold);
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .center-content {
    min-height: 200px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  /* Mobile responsive */
  @media (max-width: 640px) {
    .metadata-grid {
      grid-template-columns: 1fr;
    }
  }
</style>

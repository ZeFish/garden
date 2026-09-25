<script>
  import { onMount, onDestroy } from "svelte";

  /**
   * The Index - HUD-style Table of Contents
   * Sticky rail on desktop, bottom sheet on mobile
   */

  /** @type {{headings: Array<{level: number, text: string, id: string, slug: string}>, theme?: string}} */
  let { headings = [], theme = "international" } = $props();

  /** @type {number|null} */
  let activeIndex = $state(null);

  /** @type {boolean} */
  let mobileSheetOpen = $state(false);

  /** @type {IntersectionObserver|null} */
  let observer = null;

  onMount(() => {
    // Set up intersection observer for scroll spy
    const options = {
      rootMargin: "-10% 0px -70% 0px", // Trigger when heading is in the middle third of viewport
      threshold: 0,
    };

    observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const id = entry.target.getAttribute("id");
          const index = headings.findIndex((h) => h.id === id);
          if (index !== -1) {
            activeIndex = index;
          }
        }
      });
    }, options);

    // Observe all heading elements
    headings.forEach((heading) => {
      const element = document.getElementById(heading.id);
      if (element) {
        observer.observe(element);
      }
    });
  });

  onDestroy(() => {
    if (observer) {
      observer.disconnect();
    }
  });

  /**
   * Scroll to heading
   */
  function scrollToHeading(id) {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
      mobileSheetOpen = false;
    }
  }

  /**
   * Toggle mobile sheet
   */
  function toggleMobileSheet() {
    mobileSheetOpen = !mobileSheetOpen;
  }
</script>

<!-- Desktop: Sticky Rail -->
<aside class="standard-index desktop-only" data-theme-variant={theme}>
  <nav class="index-nav">
    {#if theme === "editorial" || theme === "humanist"}
      <!-- Editorial/Humanist: In-text style -->
      <div class="index-prose">
        <p class="index-label">In this article:</p>
        <p class="index-sentence">
          {#each headings as heading, i}
            {#if heading.level === 2}
              <button
                class="index-link"
                class:active={activeIndex === i}
                onclick={() => scrollToHeading(heading.id)}
              >
                {heading.text}
              </button>{#if i < headings.length - 1},{/if}
            {/if}
          {/each}
        </p>
      </div>
    {:else if theme === "documentation"}
      <!-- Documentation: Spec Sheet -->
      <ul class="index-list technical">
        {#each headings as heading, i}
          <li
            class="index-item level-{heading.level}"
            class:active={activeIndex === i}
          >
            <button
              class="index-link"
              onclick={() => scrollToHeading(heading.id)}
            >
              <span class="index-number">{i + 1}.{heading.level - 1}</span>
              <span class="index-text">{heading.text}</span>
            </button>
          </li>
        {/each}
      </ul>
    {:else}
      <!-- International: Subway Map -->
      <ul class="index-list subway no-bullet no-rhythm">
        {#each headings as heading, i}
          <li
            class="index-item level-{heading.level}"
            class:active={activeIndex === i}
          >
            <button
              class="index-link"
              onclick={() => scrollToHeading(heading.id)}
            >
              <span class="index-dot"></span>
              <span class="index-text">{heading.text}</span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </nav>
</aside>

<!-- Mobile: Bottom Sheet -->
<div class="mobile-index-trigger mobile-only">
  <button
    class="index-toggle-btn"
    onclick={toggleMobileSheet}
    aria-label="Toggle table of contents"
  >
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
    >
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </svg>
  </button>
</div>

{#if mobileSheetOpen}
  <div
    class="mobile-sheet-overlay"
    role="button"
    tabindex="0"
    onclick={toggleMobileSheet}
    onkeydown={(e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggleMobileSheet();
      }
    }}
  ></div>
  <div class="mobile-sheet" data-theme-variant={theme}>
    <div class="mobile-sheet-header">
      <h3>Contents</h3>
      <button class="close-btn" onclick={toggleMobileSheet}>×</button>
    </div>
    <nav class="mobile-sheet-content">
      <ul class="index-list no-bullet">
        {#each headings as heading, i}
          <li
            class="index-item level-{heading.level}"
            class:active={activeIndex === i}
          >
            <button
              class="index-link secondary"
              onclick={() => scrollToHeading(heading.id)}
            >
              {heading.text}
            </button>
          </li>
        {/each}
      </ul>
    </nav>
  </div>
{/if}

<style>
  /* Base styling - minimal and elegant */
  .standard-index {
    position: fixed;
    right: var(--page-padding);
    top: var(--space-3);
    max-width: var(--space-7);
    max-height: calc(80vh);
    overflow-y: auto;
    grid-column: 10 / 13;
    padding: 0;
    transition: all var(--transition);
    opacity: 0.5;
    font-size: var(--scale-d3);
    font-family: var(--font-interface);
  }
  .standard-index:hover {
    opacity: 1;
  }
  .desktop-only {
    display: block;
  }

  .mobile-only {
    display: none;
  }

  /* Index navigation */
  .index-nav {
    display: flex;
    flex-direction: column;
    gap: var(--space-d2);
  }

  .index-list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 0;
  }

  .index-item {
    position: relative;
    margin: 0;
  }

  .index-link {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 0;
    background: none;
    border: none;
    padding: var(--space-d8) var(--space-d4);
    margin: 0;
    color: var(--color-subtle);
    cursor: pointer;
    text-align: left;
    width: 100%;
    transition: color var(--transition);
    font-family: inherit;
    font-size: inherit;
    box-shadow: none;

    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .index-link:hover {
    color: var(--color-accent);
  }

  .index-link.active,
  .index-item.active .index-link {
    color: var(--color-foreground);
  }

  .index-link::before {
    content: "";
    position: absolute;
    left: calc(var(--space-d2) * -1);
    top: 0;
    bottom: 0;
    width: var(--stroke-width);
    background: transparent;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .level-1 .index-link::before {
    display: none !important;
  }

  /* Indentation for nested headings */
  .level-2 {
    padding-left: var(--space-d2);
  }
  .level-3 {
    padding-left: var(--space-d2);
  }
  .level-4 {
    padding-left: var(--space-d2);
  }
  .level-5 {
    padding-left: var(--space-d2);
  }
  .level-6 {
    padding-left: var(--space-d2);
  }

  /* Mobile Bottom Sheet */
  .mobile-index-trigger {
    position: fixed;
    bottom: var(--page-padding);
    right: var(--page-padding);
    z-index: 100;
  }

  .index-toggle-btn {
    width: var(--space-2);
    height: var(--space-2);
    border-radius: 50%;
    background: transparent;
    color: var(--color-on-accent);
    border: var(--border);
    box-shadow: var(--shadow-lg);
    color: var(--color-subtle);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: var(--transition);
  }

  .index-toggle-btn:hover {
    transform: scale(1.05);
  }

  .mobile-sheet-overlay {
    position: fixed;
    inset: 0;
    background: transparent;
    backdrop-filter: var(--filter-blur);
    z-index: 200;
    animation: fade-in var(--transition);
  }

  .mobile-sheet {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    max-height: 70vh;
    background: var(--color-surface);
    border-radius: var(--radius);
    backdrop-filter: blur(28px);
    border: var(--border);
    z-index: 201;
    animation: slide-up var(--transition);
    display: flex;
    flex-direction: column;
  }

  .mobile-sheet-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: var(--space);
    border-bottom: var(--border);
  }

  .mobile-sheet-header h3 {
    margin: 0;
    font-size: var(--scale);
  }

  .close-btn {
    font-size: var(--scale);
    padding: 0;
    margin: 0;
    width: var(--space);
    height: var(--space);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .mobile-sheet-content {
    overflow-y: auto;
    padding: var(--space);
  }

  @keyframes fade-in {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  @keyframes slide-up {
    from {
      transform: translateY(100%);
    }
    to {
      transform: translateY(0);
    }
  }

  /* Responsive behavior */
  @media (max-width: 1024px) {
    .desktop-only {
      display: none;
    }

    .mobile-only {
      display: block;
    }
  }
</style>

<script>
  /**
   * ManualNav - Sidebar Navigation for The Standard Manual
   *
   * Shows hierarchical navigation with sections and pages.
   * Sticky sidebar that follows you as you scroll.
   */

  import { onMount } from "svelte";

  let { structure = [], currentPath = "" } = $props();

  let isOpen = $state(false);

  function toggleNav() {
    isOpen = !isOpen;
  }

  function isActive(pagePath) {
    return currentPath === pagePath || currentPath.startsWith(pagePath + "/");
  }

  // Close nav on mobile when navigating
  onMount(() => {
    const handleNavigation = () => {
      if (window.innerWidth < 768) {
        isOpen = false;
      }
    };

    document.addEventListener("astro:after-swap", handleNavigation);
    return () =>
      document.removeEventListener("astro:after-swap", handleNavigation);
  });
</script>

<!-- Mobile toggle button -->
<button
  class="manual-nav-toggle"
  onclick={toggleNav}
  aria-label="Toggle navigation"
  class:open={isOpen}
>
  <span class="hamburger"></span>
</button>

<!-- Navigation sidebar -->
<nav class="manual-nav mt-3" class:open={isOpen}>
  <!--div class="manual-nav-header">
    <h2><a href="/manual">The Standard Manual</a></h2>
  </div-->

  <div class="manual-nav-content">
    {#each structure as section}
      <div class="manual-section">
        {#if !section.isSingle}
          <h3 class="section-title">{section.title}</h3>
        {/if}

        <ul class="page-list no-bullet no-rhythm">
          {#each section.pages as page}
            <li class:active={isActive(page.slug)}>
              <a class="" href="/manual/{page.slug}">
                {page.title}
              </a>
            </li>
          {/each}
        </ul>
      </div>
    {/each}
  </div>
</nav>

<style>
  .manual-nav-toggle {
    position: fixed;
    top: var(--space-4);
    left: var(--gap-body);
    z-index: 100;
    width: var(--space);
    height: var(--space);
    padding: 0;
    background: var(--color-surface);

    box-shadow: none;
    border-radius: var(--radius);
    cursor: pointer;
    display: none;
    align-items: center;
    justify-content: center;
  }

  .manual-nav-toggle .hamburger {
    display: block;
    width: var(--size-xs);
    height: var(--stroke-width);
    background: var(--color-subtle);
    position: relative;
  }

  .manual-nav-toggle .hamburger::before,
  .manual-nav-toggle .hamburger::after {
    content: "";
    position: absolute;
    left: 0;
    width: var(--size-xs);
    height: var(--stroke-width);
    background: var(--color-subtle);
    transition: all var(--transition);
  }

  .manual-nav-toggle .hamburger::before {
    top: calc(var(--space-d3) * -1);
  }

  .manual-nav-toggle .hamburger::after {
    bottom: calc(var(--space-d3) * -1);
  }

  .manual-nav-toggle.open .hamburger {
    background: transparent;
  }

  .manual-nav-toggle.open .hamburger::before {
    transform: rotate(45deg);
    transition: all var(--transition);
    top: 0;
  }

  .manual-nav-toggle.open .hamburger::after {
    transform: rotate(-45deg);
    transition: all var(--transition);
    bottom: 0;
  }

  .manual-nav {
    position: sticky;
    top: 0;
    left: 0;
    width: 0;
    max-height: calc(100vh - var(--stdn-header-height, 4rem) - 2rem);
    overflow-y: auto;
    margin-inline-end: var(--space);
    padding-inline-end: var(--space-6);
    padding-block-start: var(--space-2);
    background: transparent;
    border-right: var(--border);
  }

  .manual-section {
    margin-bottom: var(--space-2);
  }

  .section-title {
    font-size: var(--size-sm);
    margin-bottom: var(--space-d2);
  }

  .page-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .page-list li {
    font-family: var(--font-interface);
    font-size: var(--size-sm);
    margin-left: var(--space-d2);
    margin-bottom: var(--space-d2);
  }
  .page-list li.active a {
    color: var(--color-accent);
  }

  /* Mobile styles */
  @media (max-width: 768px) {
    .manual-nav-toggle {
      display: flex;
    }

    .manual-nav {
      position: fixed;
      top: 0;
      left: 0;
      width: auto;
      height: 100vh;
      max-height: 100vh;
      transform: translateX(-100%);
      transition: var(--transition);
      padding-inline: var(--gap-body);
      padding-block-start: var(--space-6);
      background: var(--color-surface);
      z-index: 99;
      box-shadow: var(--shadow-lg);
      backdrop-filter: var(--filter-blur);
    }

    .manual-nav.open {
      transform: translateX(0);
    }
  }
</style>

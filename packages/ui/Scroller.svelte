<script>
  /**
   * @component Scroller
   * @description A thin fixed reading-progress bar across the top of the
   * viewport, filling as the page scrolls. No props — use the `<Scroller />`
   * Astro wrapper instead of this directly, so hydration isn't your problem.
   */
  let progress = $state(0);

  function updateProgress() {
    const scrollTop = window.scrollY;
    const docHeight =
      document.documentElement.scrollHeight - window.innerHeight;
    // A page that does not scroll has no height to divide by.
    progress = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
  }

  $effect(() => {
    window.addEventListener("scroll", updateProgress, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateProgress);
    };
  });
</script>

<div class="progress-container">
  <div class="progress-bar" style="width: {progress}%"></div>
</div>

<style>
  .progress-container {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: var(--stroke-width-lg);
    z-index: var(--z-toast);
    pointer-events: none;
    margin-top: 0 !important;
  }

  .progress-bar {
    height: 100%;
    background-color: oklch(from var(--color-foreground) l c h / 0.15);
    backdrop-filter: var(--filter-glass);
    box-shadow: var(--shadow-lg) !important;
    transition: width var(--transition-fast);
    border-radius: var(--radius);
    margin-top: 0 !important;
  }
</style>

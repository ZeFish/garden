<script>
  import { onMount } from "svelte";

  /**
   * @type {{
   *   slides: string[],
   *   title: string,
   *   theme?: string,
   *   articleUrl: string
   * }}
   */
  let { slides = [], title = "", theme = "", articleUrl = "" } = $props();

  let currentIndex = $state(0);
  let isFullscreen = $state(false);
  /** @type {HTMLElement | null} */
  let deckEl = $state(null);
  /** @type {HTMLElement | null} */
  let stageEl = $state(null);
  /** @type {HTMLElement | null} */
  let currentSlideEl = $state(null);

  let touchStartX = 0;
  let touchStartY = 0;

  let totalSlides = $derived(slides.length);
  let currentSlideHtml = $derived(slides[currentIndex] || "");
  let progressPercent = $derived(
    totalSlides > 0 ? Math.round(((currentIndex + 1) / totalSlides) * 100) : 0
  );

  function goToSlide(index) {
    if (index >= 0 && index < totalSlides) {
      currentIndex = index;
      if (typeof window !== "undefined") {
        window.location.hash = String(index + 1);
      }
      if (stageEl) {
        stageEl.scrollTop = 0;
      }
    }
  }

  function nextSlide() {
    if (currentIndex < totalSlides - 1) {
      goToSlide(currentIndex + 1);
    }
  }

  function prevSlide() {
    if (currentIndex > 0) {
      goToSlide(currentIndex - 1);
    }
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      // Prefer fullscreening document.documentElement so all theme tokens,
      // data-theme attributes, and styles on <html> remain 100% active.
      const target = document.documentElement || deckEl;
      if (target?.requestFullscreen) {
        target.requestFullscreen().catch(() => {
          deckEl?.requestFullscreen().catch(() => {});
        });
      } else if (deckEl?.requestFullscreen) {
        deckEl.requestFullscreen().catch(() => {});
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }
  }

  function handleKeydown(e) {
    // Avoid capturing keys when user is typing in an input or textarea
    const tag = (e.target)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    switch (e.key) {
      case "ArrowRight":
      case "ArrowDown":
      case "PageDown":
      case " ":
        e.preventDefault();
        nextSlide();
        break;
      case "ArrowLeft":
      case "ArrowUp":
      case "PageUp":
      case "Backspace":
        e.preventDefault();
        prevSlide();
        break;
      case "Home":
        e.preventDefault();
        goToSlide(0);
        break;
      case "End":
        e.preventDefault();
        goToSlide(totalSlides - 1);
        break;
      case "f":
      case "F":
        e.preventDefault();
        toggleFullscreen();
        break;
    }
  }

  function handleTouchStart(e) {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }

  function handleTouchEnd(e) {
    const deltaX = e.changedTouches[0].clientX - touchStartX;
    const deltaY = e.changedTouches[0].clientY - touchStartY;
    // Horizontal swipe threshold 45px, more horizontal than vertical
    if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY)) {
      if (deltaX < 0) {
        nextSlide();
      } else {
        prevSlide();
      }
    }
  }

  /**
   * Applies iA Presenter layout patterns to the current slide DOM element:
   * - Split layout (text on left, media on right)
   * - Gallery grid (2, 3, 4 images)
   * - Hero slide (single image)
   * - Cover slide (title keynote)
   */
  function applyLayout(slide) {
    if (!slide) return;

    slide.classList.remove("stnd-layout-cover", "stnd-layout-gallery", "stnd-layout-gallery-2", "stnd-layout-gallery-3", "stnd-layout-gallery-4", "stnd-layout-split", "stnd-layout-hero");

    const imgs = Array.from(slide.querySelectorAll("img"));

    if (imgs.length === 0) {
      const hasH1 = slide.querySelector("h1");
      const hasContent = slide.querySelector("ul, ol, table, pre:not(.frontmatter)");
      if (hasH1 && !hasContent) {
        slide.classList.add("stnd-layout-cover");
      }
      return;
    }

    const mediaElements = [];
    imgs.forEach((img) => {
      let top = img;
      while (top.parentElement && top.parentElement !== slide) {
        top = top.parentElement;
      }
      if (!mediaElements.includes(top)) {
        mediaElements.push(top);
      }
    });

    const nonMedia = Array.from(slide.children).filter(
      (child) => !mediaElements.includes(child)
    );

    const hasText = nonMedia.some((el) => {
      return el.matches("h1, h2, h3, h4, h5, h6, p, ul, ol, blockquote, .callout, table, pre");
    });

    // Case 1: Multiple images without rich text -> Comparison Gallery / Grid
    if (mediaElements.length >= 2 && !slide.querySelector("ul, ol, table, pre, blockquote")) {
      const count = Math.min(mediaElements.length, 4);
      slide.classList.add("stnd-layout-gallery", `stnd-layout-gallery-${count}`);
      const grid = document.createElement("div");
      grid.className = `stnd-images-grid stnd-images-grid-${count}`;
      mediaElements.forEach((m) => grid.appendChild(m));
      slide.appendChild(grid);
      return;
    }

    // Case 2: Text + Image(s) -> Split Layout
    if (hasText && mediaElements.length > 0) {
      slide.classList.add("stnd-layout-split");

      const splitContainer = document.createElement("div");
      splitContainer.className = "stnd-slide-split";

      const textCol = document.createElement("div");
      textCol.className = "stnd-slide-text";

      const mediaCol = document.createElement("div");
      mediaCol.className = "stnd-slide-media";

      // Keep primary heading at the slide root level so it spans 100% width across the top
      const firstHeading = nonMedia.find((el) => el.matches("h1, h2, h3"));
      const bodyElements = nonMedia.filter((el) => el !== firstHeading);

      bodyElements.forEach((el) => textCol.appendChild(el));
      mediaElements.forEach((m) => mediaCol.appendChild(m));

      splitContainer.appendChild(textCol);
      splitContainer.appendChild(mediaCol);

      if (firstHeading) {
        slide.appendChild(firstHeading);
      }
      slide.appendChild(splitContainer);
      return;
    }

    // Case 3: Solo image without body text -> Hero
    if (mediaElements.length === 1 && !hasText) {
      slide.classList.add("stnd-layout-hero");
      return;
    }
  }

  $effect(() => {
    // Whenever slide index changes, apply layout and auto-fit
    if (currentSlideEl) {
      applyLayout(currentSlideEl);
    }
    if (stageEl) {
      stageEl.scrollTop = 0;
    }
  });

  onMount(() => {
    // Read initial slide from URL hash if available (e.g. #3 -> slide index 2)
    const hash = window.location.hash.replace("#", "");
    const initialSlide = parseInt(hash, 10);
    if (!isNaN(initialSlide) && initialSlide >= 1 && initialSlide <= totalSlides) {
      currentIndex = initialSlide - 1;
    }

    const onFullscreenChange = () => {
      isFullscreen = !!(document.fullscreenElement || document["webkitFullscreenElement"]);
    };

    window.addEventListener("keydown", handleKeydown);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("webkitfullscreenchange", onFullscreenChange);

    return () => {
      window.removeEventListener("keydown", handleKeydown);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", onFullscreenChange);
    };
  });
</script>

<div
  class="stnd-presentation-deck"
  data-fullscreen={isFullscreen ? "" : undefined}
  data-theme={theme || undefined}
  bind:this={deckEl}
  ontouchstart={handleTouchStart}
  ontouchend={handleTouchEnd}
  role="region"
  aria-label={title}
  tabindex="0"
>
  <!-- Top Progress Bar -->
  <div class="stnd-deck-progress-track">
    <div class="stnd-deck-progress-fill" style="width: {progressPercent}%;"></div>
  </div>

  <!-- Main Slide Stage -->
  <div class="stnd-slide-stage" bind:this={stageEl}>
    <article
      class="stnd-slide-content"
      bind:this={currentSlideEl}
    >
      {@html currentSlideHtml}
    </article>
  </div>

  <!-- Bottom Floating HUD Bar -->
  <nav class="stnd-deck-hud" aria-label="Slide controls">
    <div class="stnd-deck-hud-left">
      <a href={articleUrl} class="stnd-deck-btn stnd-deck-btn-mode" title="Lire en mode article continu">
        <svg class="stnd-deck-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z"></path>
          <path d="M6 6h10"></path>
          <path d="M6 10h10"></path>
          <path d="M6 14h6"></path>
        </svg>
        <span>Article</span>
      </a>
    </div>

    <div class="stnd-deck-hud-center">
      <button
        type="button"
        class="stnd-deck-btn stnd-deck-btn-nav"
        onclick={prevSlide}
        disabled={currentIndex === 0}
        aria-label="Previous slide"
        title="Previous (←)"
      >
        <svg class="stnd-deck-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="15 18 9 12 15 6"></polyline>
        </svg>
      </button>

      <span class="stnd-deck-counter" aria-live="polite">
        {currentIndex + 1} <span class="stnd-deck-counter-sep">/</span> {totalSlides}
      </span>

      <button
        type="button"
        class="stnd-deck-btn stnd-deck-btn-nav"
        onclick={nextSlide}
        disabled={currentIndex === totalSlides - 1}
        aria-label="Next slide"
        title="Next (→)"
      >
        <svg class="stnd-deck-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="9 18 15 12 9 6"></polyline>
        </svg>
      </button>
    </div>

    <div class="stnd-deck-hud-right">
      <button
        type="button"
        class="stnd-deck-btn stnd-deck-btn-fullscreen"
        onclick={toggleFullscreen}
        aria-label="Toggle Fullscreen"
        title="Plein écran (F)"
      >
        {#if isFullscreen}
          <svg class="stnd-deck-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="4 14 10 14 10 20"></polyline>
            <polyline points="20 10 14 10 14 4"></polyline>
            <line x1="14" y1="10" x2="21" y2="3"></line>
            <line x1="3" y1="21" x2="10" y2="14"></line>
          </svg>
        {:else}
          <svg class="stnd-deck-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="15 3 21 3 21 9"></polyline>
            <polyline points="9 21 3 21 3 15"></polyline>
            <line x1="21" y1="3" x2="14" y2="10"></line>
            <line x1="3" y1="21" x2="10" y2="14"></line>
          </svg>
        {/if}
      </button>
    </div>
  </nav>
</div>

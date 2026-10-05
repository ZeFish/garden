/**
 * Image Zoom — DOM Enhancer
 *
 * Click-to-zoom lightbox for images with keyboard navigation.
 * Progressively enhanced — if JS is disabled, images stay as-is.
 *
 * Features:
 * - Click any image to open a full-screen overlay
 * - Arrow keys to navigate between images
 * - Escape, Space, or click backdrop to close
 * - Auto-closes on scroll
 * - Idempotent — safe to call init multiple times
 * - Works with View Transitions (call rescan after navigation)
 *
 * @module @stnd/client/image-zoom
 */

import Log from "@stnd/log";

const log = Log({ scope: "Image Zoom" });

/** @type {ImageZoom | null} */
let instance = null;

/**
 * Lightweight image zoom lightbox.
 *
 * Only one instance should exist per page. Use the module-level
 * helpers (initImageZoom / rescanImages) instead of constructing directly.
 */
export class ImageZoom {
  /** @param {{ selector?: string, enableKeyboardNav?: boolean }} [options] */
  constructor(options = {}) {
    this.options = {
      selector: ".prose img:not([data-no-zoom])",
      enableKeyboardNav: true,
      ...options,
    };

    /** @type {HTMLDivElement | null} */
    this.overlay = null;
    /** @type {HTMLImageElement | null} */
    this.originalImage = null;
    /** @type {HTMLImageElement[]} */
    this.images = [];

    // Stable references for event listener add/remove
    this._onKeydown = this._handleKeydown.bind(this);
    this._onClose = this.close.bind(this);
    this._onClick = this._handleClick.bind(this);

    this._attach();
  }

  // ── Lifecycle ───────────────────────────────────────────────

  /** Attach the global click listener. */
  _attach() {
    document.documentElement.classList.add("js-image-zoom-enabled");
    document.addEventListener("click", this._onClick);
  }

  /**
   * Re-scan the DOM for zoomable images.
   * Call after View Transition navigation or dynamic content insertion.
   *
   * @returns {number} Number of zoomable images found
   */
  rescan() {
    this._refreshImages();

    // Ensure the CSS marker class survives full-page swaps
    document.documentElement.classList.add("js-image-zoom-enabled");

    // Rebind to be safe (removes first to avoid duplication)
    document.removeEventListener("click", this._onClick);
    document.addEventListener("click", this._onClick);

    log.debug(`Rescanned — ${this.images.length} zoomable image(s)`);
    return this.images.length;
  }

  /** Tear down the instance completely. */
  destroy() {
    if (this.overlay) this.close();
    document.removeEventListener("click", this._onClick);
    document.documentElement.classList.remove("js-image-zoom-enabled");
  }

  // ── Internal ────────────────────────────────────────────────

  /** Refresh the cached list of zoomable images. */
  _refreshImages() {
    this.images = Array.from(document.querySelectorAll(this.options.selector));
  }

  /**
   * Global click handler — opens the overlay when an image is clicked,
   * or closes it when clicking outside.
   * @param {MouseEvent} e
   */
  _handleClick(e) {
    // Only allow zoom on desktop viewports (>= 768px) with fine pointer
    if (
      window.innerWidth < 768 ||
      (typeof window.matchMedia === "function" &&
        window.matchMedia("(pointer: coarse)").matches)
    ) {
      return;
    }

    const target = /** @type {HTMLElement | null} */ (e.target);
    const img = /** @type {HTMLImageElement | null} */ (target?.closest(this.options.selector));

    if (img) {
      if (!this.overlay) {
        e.preventDefault();
        e.stopPropagation();
        this.open(img);
      } else {
        e.preventDefault();
        this.close();
      }
    } else if (this.overlay) {
      // Click outside the image while the overlay is visible
      e.preventDefault();
      this.close();
    }
  }

  /**
   * Keyboard handler — Escape closes, arrows navigate.
   * @param {KeyboardEvent} e
   */
  _handleKeydown(e) {
    if (!this.overlay) return;

    switch (e.key) {
      case "Escape":
      case " ":
        e.preventDefault();
        this.close();
        break;
      case "ArrowLeft":
      case "ArrowUp":
        e.preventDefault();
        this._navigate(-1);
        break;
      case "ArrowRight":
      case "ArrowDown":
        e.preventDefault();
        this._navigate(1);
        break;
    }
  }

  // ── Open / Close / Navigate ─────────────────────────────────

  /**
   * Open the lightbox overlay for a given image.
   * @param {HTMLImageElement} img
   */
  open(img) {
    if (this.overlay) return;

    this.originalImage = img;

    // Build overlay
    this.overlay = document.createElement("div");
    this.overlay.className = "image-zoom-overlay";

    const zoomed = new Image();
    zoomed.src = img.src;
    zoomed.alt = img.alt;
    this.overlay.appendChild(zoomed);

    document.body.appendChild(this.overlay);
    document.documentElement.classList.add("image-zoomed-active");

    if (this.options.enableKeyboardNav) {
      document.addEventListener("keydown", this._onKeydown);
    }

    // Close on scroll — bind after a short delay so a spurious scroll
    // event fired while the overlay is opening (e.g. from the scroll-lock
    // reflow) doesn't immediately close it before it's ever visible.
    this._scrollBindTimer = setTimeout(() => {
      if (this.overlay) window.addEventListener("scroll", this._onClose);
    }, 300);

    // Trigger CSS transition
    requestAnimationFrame(() => {
      if (this.overlay) this.overlay.classList.add("is-visible");
    });
  }

  /** Close the lightbox overlay. */
  close() {
    if (!this.overlay) return;

    clearTimeout(this._scrollBindTimer);
    window.removeEventListener("scroll", this._onClose);

    this.overlay.classList.remove("is-visible");
    this.overlay.style.pointerEvents = "none"; // Stop blocking clicks immediately

    // Safety: Ensure it gets removed even if transitionend doesn't fire
    const cleanup = () => {
      if (this.overlay) {
        this.overlay.remove();
        this.overlay = null;
      }
    };

    const timer = setTimeout(cleanup, 600); // Slightly longer than 0.5s transition

    this.overlay.addEventListener(
      "transitionend",
      () => {
        clearTimeout(timer);
        cleanup();
      },
      { once: true },
    );

    document.documentElement.classList.remove("image-zoomed-active");
    this.originalImage = null;

    if (this.options.enableKeyboardNav) {
      document.removeEventListener("keydown", this._onKeydown);
    }
  }

  /**
   * Navigate to the next or previous image.
   * @param {number} direction — +1 for next, -1 for previous
   */
  _navigate(direction) {
    if (!this.originalImage) return;

    this._refreshImages();

    const idx = this.images.indexOf(this.originalImage);
    if (idx === -1) return;

    const next = (idx + direction + this.images.length) % this.images.length;
    const nextImg = this.images[next];

    if (nextImg && this.overlay) {
      const zoomed = this.overlay.querySelector("img");
      if (zoomed) {
        zoomed.src = nextImg.src;
        zoomed.alt = nextImg.alt;
      }
      this.originalImage = nextImg;
    }
  }
}

// ── Module-level helpers ──────────────────────────────────────

/**
 * Create (or return existing) ImageZoom instance.
 * Safe to call multiple times — only one instance is created.
 *
 * @param {{ selector?: string, enableKeyboardNav?: boolean }} [options]
 * @returns {ImageZoom}
 */
export function initImageZoom(options) {
  if (!instance) {
    instance = new ImageZoom(options);
    log.debug("Initialized");
  }
  return instance;
}

/**
 * Re-scan the DOM for zoomable images.
 * Call after View Transition navigation to pick up new content.
 *
 * @returns {number} Number of zoomable images found, or 0 if not initialized
 */
export function rescanImages() {
  if (instance) {
    return instance.rescan();
  }
  return 0;
}

/**
 * Get the current singleton instance (if any).
 * @returns {ImageZoom | null}
 */
export function getImageZoom() {
  return instance;
}

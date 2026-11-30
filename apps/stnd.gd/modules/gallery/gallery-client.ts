/**
 * 🖼️ Gallery & Photo Download Client Script
 *
 * Interactive photo multi-selection, floating action dock, and fflate batch downloading
 * for notes with `type: gallery` or `download: true`.
 */

export function initGallery() {
  const isDownloadDisabled = document.body.classList.contains("stnd-download-disabled");
  const isDownloadAllowed = document.body.classList.contains("stnd-download-allowed");
  const isGalleryMode = document.body.classList.contains("stnd-gallery-mode");

  const container = document.querySelector("main.note, .standard-press, .note-content");
  if (!container) return;

  const images = Array.from(container.querySelectorAll("img")).filter(
    (img) => !img.closest(".welcome-banner, .profile-card, header, footer, [data-no-download]"),
  );
  if (images.length === 0) {
    document
      .querySelectorAll<HTMLElement>("[data-note-download], .note-download-row")
      .forEach((el) => {
        el.style.display = "none";
      });
    return;
  }

  // Clean up any existing dock from previous page transitions
  const existingDock = document.querySelector(".gallery-floating-dock");
  if (existingDock) existingDock.remove();

  // If download is explicitly disabled, hide any download buttons and do not attach selection
  if (isDownloadDisabled) {
    document
      .querySelectorAll<HTMLElement>("[data-note-download], .note-download-row")
      .forEach((el) => {
        el.style.display = "none";
      });
    return;
  }

  // Download is allowed if body has class or if an authored ::download button exists
  const hasAuthoredDownloadBtn = !!container.querySelector("[data-note-download]");
  if (!isDownloadAllowed && !hasAuthoredDownloadBtn && !isGalleryMode) {
    return;
  }

  const selectedSet = new Set<HTMLImageElement>();
  let lastSelectedIndex: number | null = null;

  const lang = (document.documentElement.lang || "en").toLowerCase();
  const isFr = lang.startsWith("fr");

  const i18n = {
    selected: (n: number) =>
      isFr
        ? `${n} photo${n > 1 ? "s" : ""} sélectionnée${n > 1 ? "s" : ""}`
        : `${n} photo${n > 1 ? "s" : ""} selected`,
    selectAll: isFr ? "Tout sélectionner" : "Select all",
    deselect: isFr ? "Désélectionner" : "Deselect",
    downloadZip: isFr ? "Télécharger ZIP" : "Download ZIP",
    downloadAll: isFr ? "Télécharger les photos" : "Download photos",
    creatingZip: isFr ? "Création du ZIP…" : "Creating ZIP…",
    errorZip: isFr
      ? "Erreur lors de la création du fichier ZIP."
      : "Error creating ZIP file.",
  };

  /** Build safe zip filename from note title */
  function getZipFilename(): string {
    const heading =
      document.querySelector("main.note h1, h1.title, h1")?.textContent?.trim() ||
      document.title?.replace(/\s*[·|—-].*$/, "").trim() ||
      "photos";
    const safe = heading
      .normalize("NFC")
      .replace(/[^\p{L}\p{N} _-]/gu, "")
      .replace(/\s+/g, "-")
      .slice(0, 80);
    return `${safe || "photos"}.zip`;
  }

  /** Execute ZIP creation using fflate and trigger browser download */
  async function downloadSet(imgs: HTMLImageElement[], triggerBtn?: HTMLElement | null) {
    if (imgs.length === 0) return;

    const originalText = triggerBtn?.textContent;
    if (triggerBtn) {
      triggerBtn.textContent = i18n.creatingZip;
      if ("disabled" in triggerBtn) (triggerBtn as HTMLButtonElement).disabled = true;
    }

    try {
      const { zipSync } = await import("fflate");
      const files: Record<string, Uint8Array> = {};
      const isMedium = document.body.classList.contains("stnd-download-medium");

      const fetchPromises = imgs.map(async (img, index) => {
        try {
          let src = img.currentSrc || img.src;
          if (!isMedium) {
            // Strip Cloudflare image transformations to get original R2 asset
            const cdnMatch = src.match(/\/cdn-cgi\/image\/[^/]+(\/cdn\/.+)$/);
            if (cdnMatch) {
              src = cdnMatch[1];
            }
          }

          const res = await fetch(src, { credentials: "omit" });
          if (!res.ok) return;
          const arrayBuffer = await res.arrayBuffer();

          let filename = src.split("/").pop()?.split("?")[0] || `photo-${index + 1}.jpg`;
          if (!filename.match(/\.(jpe?g|png|webp|avif|gif)$/i)) {
            filename += ".jpg";
          }
          files[filename] = new Uint8Array(arrayBuffer);
        } catch (e) {
          console.error("Gallery: Failed to fetch image for ZIP:", e);
        }
      });

      await Promise.all(fetchPromises);

      const zipped = zipSync(files, { level: 6 });
      const blob = new Blob([zipped], { type: "application/zip" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = getZipFilename();
      link.click();
      URL.revokeObjectURL(link.href);
    } catch (err) {
      console.error("Gallery ZIP Download error:", err);
      alert(i18n.errorZip);
    } finally {
      if (triggerBtn && originalText !== undefined) {
        triggerBtn.textContent = originalText;
        if ("disabled" in triggerBtn) (triggerBtn as HTMLButtonElement).disabled = false;
      }
    }
  }

  // Wire authored [data-note-download] buttons (e.g. from ::download)
  document.querySelectorAll<HTMLButtonElement>("[data-note-download]").forEach((btn) => {
    if (btn.dataset.wired) return;
    btn.dataset.wired = "true";
    if (!btn.textContent || !btn.textContent.trim()) {
      btn.textContent = i18n.downloadAll;
    }
    btn.addEventListener("click", async (e) => {
      e.preventDefault();
      const targetImages = selectedSet.size > 0 ? Array.from(selectedSet) : images;
      await downloadSet(targetImages, btn);
    });
  });

  // If download is allowed but neither chrome UI nor ::download provides a button
  // (e.g. hideLayout / garden-brand: false), add a discreet fallback at the bottom.
  const hasChromeDownloadBtn = !!document.querySelector(
    "header [data-note-download], footer [data-note-download]",
  );
  if (
    isDownloadAllowed &&
    !hasAuthoredDownloadBtn &&
    !hasChromeDownloadBtn &&
    !container.querySelector(".note-download-row")
  ) {
    const downloadRow = document.createElement("div");
    downloadRow.className = "note-download-row";
    const dlBtn = document.createElement("button");
    dlBtn.type = "button";
    dlBtn.className = "btn note-download outline";
    dlBtn.dataset.noteDownload = "";
    dlBtn.textContent = i18n.downloadAll;
    dlBtn.dataset.wired = "true";
    dlBtn.addEventListener("click", async (e) => {
      e.preventDefault();
      const targetImages = selectedSet.size > 0 ? Array.from(selectedSet) : images;
      await downloadSet(targetImages, dlBtn);
    });
    downloadRow.appendChild(dlBtn);
    container.appendChild(downloadRow);
  }

  // Build Floating Action Dock
  const dock = document.createElement("div");
  dock.className = "gallery-floating-dock";
  dock.innerHTML = `
    <span class="gallery-dock-count">${i18n.selected(0)}</span>
    <button class="gallery-dock-btn" id="gallery-select-all">${i18n.selectAll}</button>
    <button class="gallery-dock-btn" id="gallery-deselect-all">${i18n.deselect}</button>
    <button class="gallery-dock-btn" id="gallery-download-zip">${i18n.downloadZip}</button>
  `;
  document.body.appendChild(dock);

  const countSpan = dock.querySelector(".gallery-dock-count")!;
  const selectAllBtn = dock.querySelector("#gallery-select-all")!;
  const deselectAllBtn = dock.querySelector("#gallery-deselect-all")!;
  const downloadZipBtn = dock.querySelector("#gallery-download-zip")!;

  function updateDock() {
    const count = selectedSet.size;
    countSpan.textContent = i18n.selected(count);
    if (count > 0) {
      dock.classList.add("is-visible");
    } else {
      dock.classList.remove("is-visible");
    }
  }

  images.forEach((img, idx) => {
    let wrapper = img.closest(".gallery-image-wrapper") as HTMLElement | null;
    if (!wrapper) {
      wrapper = document.createElement("div");
      wrapper.className = "gallery-image-wrapper";
      img.parentNode?.insertBefore(wrapper, img);
      wrapper.appendChild(img);

      const badge = document.createElement("div");
      badge.className = "gallery-select-badge";
      badge.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
      wrapper.appendChild(badge);

      wrapper.addEventListener("click", (e) => {
        const mouseEvent = e as MouseEvent;

        if (mouseEvent.shiftKey && lastSelectedIndex !== null) {
          // Range select
          const start = Math.min(lastSelectedIndex, idx);
          const end = Math.max(lastSelectedIndex, idx);
          for (let i = start; i <= end; i++) {
            const targetImg = images[i];
            const targetWrapper = targetImg.closest(".gallery-image-wrapper");
            selectedSet.add(targetImg);
            targetWrapper?.classList.add("is-selected");
          }
        } else {
          // Toggle single
          if (selectedSet.has(img)) {
            selectedSet.delete(img);
            wrapper?.classList.remove("is-selected");
          } else {
            selectedSet.add(img);
            wrapper?.classList.add("is-selected");
          }
          lastSelectedIndex = idx;
        }
        updateDock();
      });
    }
  });

  selectAllBtn.addEventListener("click", () => {
    images.forEach((img) => {
      selectedSet.add(img);
      img.closest(".gallery-image-wrapper")?.classList.add("is-selected");
    });
    updateDock();
  });

  deselectAllBtn.addEventListener("click", () => {
    selectedSet.clear();
    images.forEach((img) => {
      img.closest(".gallery-image-wrapper")?.classList.remove("is-selected");
    });
    updateDock();
  });

  downloadZipBtn.addEventListener("click", async () => {
    if (selectedSet.size === 0) return;
    await downloadSet(Array.from(selectedSet), downloadZipBtn as HTMLButtonElement);
  });
}

// Auto-run if DOM is ready or on DOMContentLoaded & astro:page-load
if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGallery);
  } else {
    initGallery();
  }
  document.addEventListener("astro:page-load", initGallery);
}

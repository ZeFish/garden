/**
 * 🖼️ Gallery Type Client Script
 *
 * Interactive photo multi-selection & JSZip batch downloading for notes with `type: gallery`.
 */

export function initGallery() {
  const container = document.querySelector(".standard-press, .note-content");
  if (!container) return;

  const images = Array.from(container.querySelectorAll("img"));
  if (images.length === 0) return;

  const selectedSet = new Set<HTMLImageElement>();
  let lastSelectedIndex: number | null = null;

  // Build Floating Action Dock
  const dock = document.createElement("div");
  dock.className = "gallery-floating-dock";
  dock.innerHTML = `
    <span class="gallery-dock-count">0 sélectionné(s)</span>
    <button class="gallery-dock-btn" id="gallery-select-all">Tout sélectionner</button>
    <button class="gallery-dock-btn" id="gallery-deselect-all">Désélectionner</button>
    <button class="gallery-dock-btn gallery-dock-btn-primary" id="gallery-download-zip">Télécharger ZIP</button>
  `;
  document.body.appendChild(dock);

  const countSpan = dock.querySelector(".gallery-dock-count")!;
  const selectAllBtn = dock.querySelector("#gallery-select-all")!;
  const deselectAllBtn = dock.querySelector("#gallery-deselect-all")!;
  const downloadZipBtn = dock.querySelector("#gallery-download-zip")!;

  function updateDock() {
    const count = selectedSet.size;
    countSpan.textContent = `${count} photo${count > 1 ? "s" : ""} sélectionnée${count > 1 ? "s" : ""}`;
    if (count > 0) {
      dock.classList.add("is-visible");
    } else {
      dock.classList.remove("is-visible");
    }
  }

  images.forEach((img, idx) => {
    // Create wrapper if not wrapped
    let wrapper = img.closest(".gallery-image-wrapper");
    if (!wrapper) {
      wrapper = document.createElement("div");
      wrapper.className = "gallery-image-wrapper";
      img.parentNode?.insertBefore(wrapper, img);
      wrapper.appendChild(img);

      const badge = document.createElement("div");
      badge.className = "gallery-select-badge";
      badge.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
      wrapper.appendChild(badge);
    }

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
    
    downloadZipBtn.textContent = "Création du ZIP...";
    (downloadZipBtn as HTMLButtonElement).disabled = true;

    try {
      // Dynamic import JSZip
      const JSZipModule = await import("jszip");
      const JSZip = JSZipModule.default || JSZipModule;
      const zip = new JSZip();

      const fetchPromises = Array.from(selectedSet).map(async (img, index) => {
        try {
          const src = img.src;
          const res = await fetch(src);
          const blob = await res.blob();
          
          let filename = src.split("/").pop()?.split("?")[0] || `photo-${index + 1}.jpg`;
          if (!filename.match(/\.(jpg|jpeg|png|webp|avif|gif)$/i)) {
            filename += ".jpg";
          }
          zip.file(filename, blob);
        } catch (e) {
          console.error("Gallery: Failed to fetch image for ZIP:", e);
        }
      });

      await Promise.all(fetchPromises);

      const content = await zip.generateAsync({ type: "blob" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(content);
      link.download = `gallery-selection.zip`;
      link.click();
      URL.revokeObjectURL(link.href);
    } catch (err) {
      console.error("Gallery ZIP Download error:", err);
      alert("Erreur lors de la création du fichier ZIP.");
    } finally {
      downloadZipBtn.textContent = "Télécharger ZIP";
      (downloadZipBtn as HTMLButtonElement).disabled = false;
    }
  });
}

// Auto-run if DOM is ready or on DOMContentLoaded
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initGallery);
} else {
  initGallery();
}

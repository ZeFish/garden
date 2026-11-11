<script>
  // GlobalDropZone.svelte - Drag and drop file uploads anywhere
  import { onMount } from "svelte";
  import { fade } from "@stnd/ui/transitions.js";
  import { actions } from "astro:actions";
  import Icon from "@stnd/icon/Icon.svelte";
  import Loader from "@stnd/icon/Loader.svelte";

  let isDragging = $state(false);
  let dragCounter = $state(0);
  let isProcessing = $state(false);
  let isDisabled = $state(false);
  let isOpen = $state(false);
  let openedByPicker = $state(false);
  let fileInput;

  // Check if we're on a writer editor page
  function shouldDisableDropZone() {
    const pathname = window.location.pathname;
    // Disable on /writer/* routes (the editor)
    return pathname === "/writer" || pathname.startsWith("/writer/");
  }

  onMount(() => {
    // Pre-warm @stnd/ingest so Vite bundles its deps before the first drop.
    // Without this, the first drop triggers a dep-optimization reload mid-request.
    import("@stnd/ingest").catch(() => {});

    // Check initial state
    isDisabled = shouldDisableDropZone();

    // Global drag event listeners
    const handleDragEnter = (e) => {
      if (isDisabled) return;
      e.preventDefault();
      e.stopPropagation();
      dragCounter++;
      if (e.dataTransfer?.types.includes("Files")) {
        isDragging = true;
      }
    };

    const handleDragLeave = (e) => {
      if (isDisabled) return;
      e.preventDefault();
      e.stopPropagation();
      dragCounter--;
      if (dragCounter === 0) {
        isDragging = false;
      }
    };

    const handleDragOver = (e) => {
      if (isDisabled) return;
      e.preventDefault();
      e.stopPropagation();
    };

    const handleDrop = async (e) => {
      if (isDisabled) return;
      e.preventDefault();
      e.stopPropagation();
      isDragging = false;
      dragCounter = 0;

      isProcessing = true;

      try {
        const { files, folderName } = await extractFilesFromDataTransfer(e.dataTransfer);
        if (files.length === 0) {
          isProcessing = false;
          return;
        }

        const MAX_FILE_SIZE = 100 * 1024 * 1024;
        const oversized = files.filter((f) => f.size > MAX_FILE_SIZE);
        if (oversized.length > 0) {
          showToast(
            `File too large (max 100 MB): ${oversized.map((f) => f.name).join(", ")}`,
            "error",
          );
          isProcessing = false;
          return;
        }

        const {
          isSupportedDocument,
          convertDocumentToMarkdown,
          extractDocumentTitle,
        } = await import("@stnd/ingest");

        const imageFiles = files.filter((f) => f.type.startsWith("image/"));
        const documentFiles = files.filter((f) => isSupportedDocument(f));

        if (imageFiles.length > 0 && documentFiles.length === 0) {
          await createGalleryNote(imageFiles, folderName);
        } else if (documentFiles.length > 0) {
          showToast(
            `Processing ${documentFiles.length} document${documentFiles.length > 1 ? "s" : ""}...`,
            "info",
          );

          const shouldRedirect = documentFiles.length === 1;
          const CONCURRENCY = 3;
          const queue = [...documentFiles];
          const workers = [];

          for (
            let i = 0;
            i < Math.min(CONCURRENCY, documentFiles.length);
            i++
          ) {
            workers.push(
              (async () => {
                while (queue.length > 0) {
                  const file = queue.shift();
                  if (file) {
                    await uploadDocument(file, shouldRedirect, {
                      convertDocumentToMarkdown,
                      extractDocumentTitle,
                    });
                  }
                }
              })(),
            );
          }

          await Promise.all(workers);

          if (documentFiles.length > 1) {
            showToast(
              `Successfully planted ${documentFiles.length} notes!`,
              "success",
            );
            if (
              window.location.pathname === "/" ||
              window.location.pathname === "/mycelium"
            ) {
              setTimeout(() => window.location.reload(), 1000);
            }
          }
        } else {
          showToast(
            "Please drop images for a gallery or supported documents (MD, TXT, DOCX, PDF, HTML, RTF).",
            "warning",
          );
        }
      } catch (error) {
        console.error("Drop error:", error);
        showToast(error.message, "error");
      } finally {
        isProcessing = false;
        if (openedByPicker) {
          // If the drop was initiated via the file picker, close the overlay
          isOpen = false;
          openedByPicker = false;
        }
      }
    };

    document.addEventListener("dragenter", handleDragEnter);
    document.addEventListener("dragleave", handleDragLeave);
    document.addEventListener("dragover", handleDragOver);
    document.addEventListener("drop", handleDrop);

    // Programmatic open/close handlers (useful for index upload button)
    const handleOpenEvent = (ev) => {
      isOpen = true;
      if (ev?.detail?.filePicker) {
        openedByPicker = true;
        if (fileInput) {
          // Give the UI a moment to update before opening the file picker
          setTimeout(() => fileInput.click(), 50);
        }
      }
    };
    const handleCloseEvent = () => {
      isOpen = false;
      openedByPicker = false;
    };

    document.addEventListener("dropzone:open", handleOpenEvent);
    document.addEventListener("dropzone:close", handleCloseEvent);

    const handleNavigationSwap = () => {
      isDisabled = shouldDisableDropZone();
      isDragging = false;
      dragCounter = 0;
    };
    document.addEventListener("astro:after-swap", handleNavigationSwap);

    return () => {
      document.removeEventListener("dragenter", handleDragEnter);
      document.removeEventListener("dragleave", handleDragLeave);
      document.removeEventListener("dragover", handleDragOver);
      document.removeEventListener("drop", handleDrop);
      document.removeEventListener("dropzone:open", handleOpenEvent);
      document.removeEventListener("dropzone:close", handleCloseEvent);
      document.removeEventListener("astro:after-swap", handleNavigationSwap);
    };
  });

  /** Recursively extracts files and root folder name from a DataTransfer object */
  async function extractFilesFromDataTransfer(dataTransfer) {
    const items = dataTransfer?.items;
    if (!items || items.length === 0) {
      return { files: Array.from(dataTransfer?.files || []), folderName: null };
    }

    const hasWebkitEntry = Array.from(items).some(
      (item) => typeof item.webkitGetAsEntry === "function",
    );
    if (!hasWebkitEntry) {
      return { files: Array.from(dataTransfer?.files || []), folderName: null };
    }

    const files = [];
    let folderName = null;

    async function traverseEntry(entry) {
      if (!entry) return;
      if (entry.isFile) {
        await new Promise((resolve) => {
          entry.file(
            (f) => {
              files.push(f);
              resolve();
            },
            () => resolve(),
          );
        });
      } else if (entry.isDirectory) {
        if (!folderName) {
          folderName = entry.name;
        }
        const dirReader = entry.createReader();
        const readAllEntries = async () => {
          const batch = await new Promise((resolve) => {
            dirReader.readEntries(resolve, () => resolve([]));
          });
          if (batch && batch.length > 0) {
            for (const child of batch) {
              await traverseEntry(child);
            }
            await readAllEntries();
          }
        };
        await readAllEntries();
      }
    }

    for (let i = 0; i < items.length; i++) {
      const entry = items[i].webkitGetAsEntry ? items[i].webkitGetAsEntry() : null;
      if (entry) {
        await traverseEntry(entry);
      }
    }

    if (files.length === 0 && dataTransfer?.files?.length > 0) {
      return { files: Array.from(dataTransfer.files), folderName: null };
    }

    return { files, folderName };
  }

  async function createGalleryNote(images, folderName = null) {
    showToast(
      folderName
        ? `Creating gallery "${folderName}" from ${images.length} images...`
        : `Creating gallery from ${images.length} images...`,
      "info",
    );
    const tempNoteId = "temp-" + Math.random().toString(36).substring(2, 10);

    const uploadPromises = images.map(async (file) => {
      try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("noteId", tempNoteId);
        const { data, error } = await actions.uploadImage(formData);
        if (error) throw new Error(error.message || "Upload failed");
        return `![${file.name}](${data.url})`;
      } catch (err) {
        console.error(`Failed to upload ${file.name}`, err);
        return `<!-- Failed to upload ${file.name} -->`;
      }
    });

    const imageMarkdownLines = await Promise.all(uploadPromises);
    const date = new Date().toLocaleDateString("en-CA");
    const title = folderName || `Gallery ${date}`;
    const content = `---
theme: gallery
---

# ${title}

${imageMarkdownLines.join("\n")}

---
*${images.length} images*`;

    const { data, error } = await actions.createNote({
      title,
      content,
      visibility: "private",
    });

    if (error) throw new Error(error.message || "Failed to create note");
    if (data?.url) {
      let targetUrl = data.url;
      if (!data?.isAuthenticated) {
        const u = new URL(targetUrl, window.location.origin);
        u.searchParams.set("welcome", "true");
        targetUrl = u.pathname + u.search;
      }
      try {
        const { navigate } = await import("astro:transitions/client");
        navigate(targetUrl);
      } catch {
        window.location.href = targetUrl;
      }
    }
  }

  async function uploadDocument(
    file,
    shouldRedirect,
    { convertDocumentToMarkdown, extractDocumentTitle },
  ) {
    showToast(`Processing ${file.name}...`, "info");
    try {
      const content = await convertDocumentToMarkdown(file);
      const title = extractDocumentTitle(content, file.name);
      const { data, error } = await actions.createNote({
        title,
        content,
        visibility: "private",
      });

      if (error) throw new Error(error.message || "Failed to create note");
      if (shouldRedirect && data?.url) {
        let targetUrl = data.url;
        if (!data?.isAuthenticated) {
          const u = new URL(targetUrl, window.location.origin);
          u.searchParams.set("welcome", "true");
          targetUrl = u.pathname + u.search;
        }
        try {
          const { navigate } = await import("astro:transitions/client");
          navigate(targetUrl);
        } catch {
          window.location.href = targetUrl;
        }
      }
      return data?.url;
    } catch (error) {
      console.error(`Failed to upload document ${file.name}:`, error);
      showToast(`Failed to process ${file.name}: ${error.message}`, "error");
      throw error;
    }
  }

  function showToast(message, type = "info") {
    window.dispatchEvent(
      new CustomEvent("toast", { detail: { message, type, duration: 4000 } }),
    );
  }

  function handleFileInputChange(e) {
    const target = e.target;
    const files = Array.from(target.files || []);
    if (files.length === 0) return;

    (async () => {
      // Reuse existing drop handling by synthesizing an event-like object
      await handleDrop({
        preventDefault() {},
        stopPropagation() {},
        dataTransfer: { files },
      });

      // Reset input so the same file(s) can be picked again
      target.value = "";
    })();
  }

  const showDropZone = $derived(isDragging || isOpen);
</script>

<input
  type="file"
  bind:this={fileInput}
  accept=".md,.markdown,image/*,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  multiple
  style="display:none"
  onchange={handleFileInputChange}
/>

{#if showDropZone || isProcessing}
  <div
    class="global-drop-zone"
    data-visible={showDropZone ? "" : undefined}
    class:processing={isProcessing}
    transition:fade={{ duration: 250 }}
  >
    <div class="drop-zone-content">
      {#if isProcessing}
        <div class="drop-zone-loader">
          <Loader />
        </div>
        <div class="drop-zone-text">Standardizing...</div>
        <div class="drop-zone-subtext">Architecting your contribution</div>
      {:else}
        <div class="drop-zone-icon">
          <Icon icon="ph:plant" />
        </div>
        <div class="drop-zone-text">Plant in the Garden</div>
        <div class="drop-zone-subtext">
          Drop photos, a folder for a Gallery, or documents for a Note
        </div>
      {/if}
    </div>
  </div>
{/if}

<style>
  .global-drop-zone {
    position: fixed;
    inset: 0;
    z-index: var(--z-modal);
    background: color-mix(in srgb, var(--color-background) 80%, transparent);
    backdrop-filter: var(--filter-blur);
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
  }

  .global-drop-zone[data-visible],
  .global-drop-zone.processing {
    pointer-events: all;
  }

  .drop-zone-content {
    text-align: center;
    color: var(--color-foreground);
    padding: var(--space-6);
    border: var(--border);
    border-radius: var(--radius);
    background: var(--color-surface);
    box-shadow: var(--shadow-lg);
    transform: scale(0.9);
    transition: transform var(--transition);
    max-width: var(--prose-width);
  }

  .global-drop-zone[data-visible] .drop-zone-content {
    transform: scale(1);
  }

  .drop-zone-icon {
    font-size: var(--scale-6);
    margin-bottom: var(--space-2);
    color: var(--color-accent);
  }

  .drop-zone-loader {
    font-size: var(--space); /* the loader is sized in em */
    margin-bottom: var(--space-4);
    display: flex;
    justify-content: center;
  }

  .drop-zone-text {
    font-size: var(--scale-2);
    font-weight: 500;
    margin-bottom: var(--space);
    font-family: var(--font-header);
  }

  .drop-zone-subtext {
    font-size: var(--scale);
    opacity: 0.6;
    line-height: var(--line-height-compact);
  }

  @media (max-width: 768px) {
    .global-drop-zone {
      display: none;
    }
  }
</style>

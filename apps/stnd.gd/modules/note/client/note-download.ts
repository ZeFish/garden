/**
 * Note photo download — the `::download` button behavior.
 *
 * A note can drop a `::download` button into its body (Press emits
 * `<button data-note-download>`). This script gathers rendered note images,
 * zips them, and downloads the bundle for visitors.
 */

const DEFAULT_LABEL = "Download photos";
const IMG_EXT = /\.(jpe?g|png|gif|webp|avif|heic|heif|tiff?)$/i;

declare global {
  interface Window {
    toast?: (message: string, kind?: string) => void;
  }
}

function toast(message: string, kind = "info") {
  if (typeof window !== "undefined" && typeof window.toast === "function") {
    window.toast(message, kind);
  }
}

/** Gather note content images only (never layout chrome). */
function gatherPhotos(): string[] {
  const scope =
    document.querySelector("main.note") ||
    document.querySelector("main.prose") ||
    document.body;
  const srcs = Array.from(scope.querySelectorAll("img"))
    .map((img) => (img as HTMLImageElement).currentSrc || (img as HTMLImageElement).src)
    .filter((src): src is string => !!src && !src.startsWith("data:"));
  return Array.from(new Set(srcs));
}

/** Build a safe zip filename from note title. */
function zipName(): string {
  const title =
    document.querySelector("main.note h1, h1.title, h1")?.textContent?.trim() ||
    document.title?.replace(/\s*[·|—-].*$/, "").trim() ||
    "photos";
  const safe = title
    .normalize("NFC")
    .replace(/[^\p{L}\p{N} _-]/gu, "")
    .replace(/\s+/g, "-")
    .slice(0, 80);
  return `${safe || "photos"}.zip`;
}

/** Turn a URL into a unique filename inside the zip. */
function fileNameFor(url: string, used: Set<string>, fallbackIndex: number): string {
  let base = "";
  try {
    base = decodeURIComponent(new URL(url, location.href).pathname.split("/").pop() || "");
  } catch {
    base = url.split("/").pop() || "";
  }
  base = base.split("?")[0] || `photo-${fallbackIndex}`;
  if (!IMG_EXT.test(base)) base += ".jpg";
  let name = base;
  let n = 2;
  while (used.has(name)) {
    const dot = base.lastIndexOf(".");
    name = `${base.slice(0, dot)}-${n}${base.slice(dot)}`;
    n += 1;
  }
  used.add(name);
  return name;
}

async function downloadPhotos(btn: HTMLButtonElement) {
  const urls = gatherPhotos();
  if (!urls.length) {
    toast("No photos to download", "error");
    return;
  }

  const label = btn.textContent || DEFAULT_LABEL;
  btn.disabled = true;
  btn.dataset.busy = "1";
  btn.textContent = "Preparing…";

  try {
    const { zipSync } = await import("fflate");
    const files: Record<string, Uint8Array> = {};
    const used = new Set<string>();
    let i = 0;
    let blocked = 0;

    for (const url of urls) {
      i += 1;
      btn.textContent = `Preparing… ${i}/${urls.length}`;
      try {
        const res = await fetch(url, { credentials: "omit", mode: "cors" });
        if (!res.ok) continue;
        const bytes = new Uint8Array(await res.arrayBuffer());
        files[fileNameFor(url, used, i)] = bytes;
      } catch {
        blocked += 1;
      }
    }

    const count = Object.keys(files).length;
    if (!count) {
      toast("Download blocked (images deny direct access)", "error");
      return;
    }

    const zipped = zipSync(files, { level: 6 });
    const blob = new Blob([zipped as BlobPart], { type: "application/zip" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = zipName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(a.href);

    toast(
      blocked
        ? `${count} photo${count > 1 ? "s" : ""} downloaded (${blocked} not accessible)`
        : `${count} photo${count > 1 ? "s" : ""} downloaded`,
      "success",
    );
  } catch (err) {
    console.error("note-download:", err);
    toast("Download failed", "error");
  } finally {
    btn.disabled = false;
    delete btn.dataset.busy;
    btn.textContent = label;
  }
}

/** Fill the default label when the author leaves `::download` empty. */
function labelButtons() {
  document.querySelectorAll<HTMLButtonElement>("[data-note-download]").forEach((btn) => {
    if (!btn.textContent || !btn.textContent.trim()) btn.textContent = DEFAULT_LABEL;
  });
}

if (typeof document !== "undefined") {
  document.addEventListener("click", (e) => {
    const btn = (e.target as HTMLElement)?.closest<HTMLButtonElement>("[data-note-download]");
    if (!btn || btn.dataset.busy) return;
    e.preventDefault();
    void downloadPhotos(btn);
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", labelButtons);
  } else {
    labelButtons();
  }
}

export {};

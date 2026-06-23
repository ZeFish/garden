/**
 * Note photo download — the `::download` button's behaviour.
 *
 * A note can drop a `::download` button into its body (Press emits a neutral
 * `<button data-note-download>`); this gives it meaning for *visitors* — the
 * friends at the party who just want the photos of their kids. It gathers the
 * note's own rendered images, zips them flat, and downloads the bundle named
 * after the note. Photos only, all-or-nothing (want just one? right-click, save).
 *
 * Why harvest the rendered images instead of calling an export API: the photos
 * are already public on the page, so this works for anonymous visitors by
 * construction — no auth, no server round-trip, nothing the server doesn't
 * already serve. The story stays on the page (it's public); the button hands
 * over the memories.
 */

const DEFAULT_LABEL = "Télécharger les photos";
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

/** The note's content images — scoped to the note body, never layout chrome. */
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

/** A safe, friendly zip name from the note's title. */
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

/** Turn a URL into a unique, extension-correct filename inside the zip. */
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
    toast("Aucune photo à télécharger", "error");
    return;
  }

  const label = btn.textContent || DEFAULT_LABEL;
  btn.disabled = true;
  btn.dataset.busy = "1";
  btn.textContent = "Préparation…";

  try {
    const { zipSync } = await import("fflate");
    const files: Record<string, Uint8Array> = {};
    const used = new Set<string>();
    let i = 0;
    let blocked = 0;

    for (const url of urls) {
      i += 1;
      btn.textContent = `Préparation… ${i}/${urls.length}`;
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
      toast("Téléchargement bloqué (les images refusent l'accès direct)", "error");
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
        ? `${count} photo${count > 1 ? "s" : ""} téléchargée${count > 1 ? "s" : ""} (${blocked} non accessible${blocked > 1 ? "s" : ""})`
        : `${count} photo${count > 1 ? "s" : ""} téléchargée${count > 1 ? "s" : ""}`,
      "success",
    );
  } catch (err) {
    console.error("note-download:", err);
    toast("Échec du téléchargement", "error");
  } finally {
    btn.disabled = false;
    delete btn.dataset.busy;
    btn.textContent = label;
  }
}

/** Fill the default label on any bare `::download` button (author left it empty). */
function labelButtons() {
  document.querySelectorAll<HTMLButtonElement>("[data-note-download]").forEach((btn) => {
    if (!btn.textContent || !btn.textContent.trim()) btn.textContent = DEFAULT_LABEL;
  });
}

if (typeof document !== "undefined") {
  // Delegated — survives client navigation; only one listener.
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

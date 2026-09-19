/**
 * DOCUMENT TO MARKDOWN CONVERTER
 *
 * Converts various document formats to clean Markdown:
 * - DOCX → Markdown (via mammoth - lazy loaded)
 * - PDF → Text → Markdown (via pdfjs-dist - lazy loaded)
 * - HTML → Markdown (via html-to-md)
 * - Text formats → pass through
 *
 * Philosophy: Strip everything that isn't content. No formatting noise.
 * The Press will apply beautiful typography automatically.
 */

import html2md from "html-to-md";

// Constants
const MAX_TITLE_LENGTH = 100; // Maximum length for extracting title from first line

/**
 * Supported document formats with their MIME types and extensions
 */
export const SUPPORTED_FORMATS = {
  // Text formats (pass through)
  text: {
    mimeTypes: ["text/plain", "text/markdown"],
    extensions: ["txt", "md", "markdown"],
    converter: "text",
  },
  // Microsoft Word
  docx: {
    mimeTypes: [
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/msword",
    ],
    extensions: ["docx", "doc"],
    converter: "docx",
  },
  // HTML
  html: {
    mimeTypes: ["text/html"],
    extensions: ["html", "htm"],
    converter: "html",
  },
  // PDF
  pdf: {
    mimeTypes: ["application/pdf"],
    extensions: ["pdf"],
    converter: "pdf",
  },
  // Rich Text Format
  rtf: {
    mimeTypes: ["application/rtf", "text/rtf"],
    extensions: ["rtf"],
    converter: "rtf",
  },
};

/**
 * Get all supported MIME types
 */
export function getSupportedMimeTypes() {
  return Object.values(SUPPORTED_FORMATS).flatMap((format) => format.mimeTypes);
}

/**
 * Get all supported file extensions
 */
export function getSupportedExtensions() {
  return Object.values(SUPPORTED_FORMATS).flatMap(
    (format) => format.extensions,
  );
}

/**
 * Check if a file is a supported document format
 */
export function isSupportedDocument(file) {
  const mimeType = file.type;
  const extension = file.name.split(".").pop()?.toLowerCase();

  // Check MIME type
  const supportedMimes = getSupportedMimeTypes();
  if (supportedMimes.includes(mimeType)) {
    return true;
  }

  // Check extension as fallback
  const supportedExts = getSupportedExtensions();
  if (extension && supportedExts.includes(extension)) {
    return true;
  }

  return false;
}

/**
 * Detect which converter to use based on file type
 */
function detectConverter(file) {
  const mimeType = file.type;
  const extension = file.name.split(".").pop()?.toLowerCase();

  for (const format of Object.values(SUPPORTED_FORMATS)) {
    if (
      format.mimeTypes.includes(mimeType) ||
      (extension && format.extensions.includes(extension))
    ) {
      return format.converter;
    }
  }

  return null;
}

/**
 * Convert plain text file to markdown (pass through)
 *
 * Defensive: ensure we always return a string even if file.text()
 * returns a non-string value in some environments.
 */
async function convertText(file) {
  const text = await file.text();
  return typeof text === "string" ? text : String(text ?? "");
}

/**
 * Convert DOCX to Markdown using mammoth (lazy loaded)
 *
 * Defensive: coerce mammoth result to string so downstream logic
 * always receives a string even when the conversion unexpectedly
 * returns undefined or a non-string.
 */
async function convertDocx(file) {
  try {
    // Lazy load mammoth only when needed
    const mammoth = (await import("mammoth")).default;

    const arrayBuffer = await file.arrayBuffer();

    // Convert DOCX to Markdown directly
    const result = await mammoth.convertToMarkdown(
      { arrayBuffer },
      {
        styleMap: [
          // Map Word styles to markdown
          "p[style-name='Heading 1'] => # ",
          "p[style-name='Heading 2'] => ## ",
          "p[style-name='Heading 3'] => ### ",
          "p[style-name='Title'] => # ",
        ],
      },
    );

    if (result.messages && result.messages.length > 0) {
      console.warn("Mammoth conversion warnings:", result.messages);
    }

    const markdown = result?.value ?? "";
    if (typeof markdown !== "string") {
      console.warn("DOCX conversion returned non-string, coercing to string");
    }
    return String(markdown);
  } catch (error) {
    console.error("DOCX conversion failed:", error);
    throw new Error(`Failed to convert DOCX: ${error.message}`);
  }
}

/**
 * Convert HTML to Markdown using html-to-md
 *
 * Defensive: coerce output to string to avoid runtime errors if
 * conversion returns a non-string or undefined in edge cases.
 */
async function convertHtml(file) {
  try {
    const html = await file.text();

    // Convert HTML to Markdown
    const markdown = html2md(html, {
      ignoreTags: ["script", "style", "iframe", "noscript"],
    });

    return String(markdown ?? "");
  } catch (error) {
    console.error("HTML conversion failed:", error);
    throw new Error(`Failed to convert HTML: ${error.message}`);
  }
}

/**
 * Convert PDF to text/markdown using pdfjs-dist
 * Note: PDF conversion extracts text only, formatting is lost
 * In browser/worker environments, we register the fake worker via globalThis.pdfjsWorker
 * so pdfjs-dist runs in-thread without failing on external worker fetches or Vite HMR scripts.
 */
async function convertPdf(file) {
  let loadingTask = null;
  try {
    // Dynamic import for pdfjs-dist (lazy load both main lib and worker)
    const [pdfjsLib, pdfjsWorker] = await Promise.all([
      import("pdfjs-dist/legacy/build/pdf.mjs"),
      import("pdfjs-dist/legacy/build/pdf.worker.mjs"),
    ]);

    // Provide the in-thread worker message handler so PDF.js doesn't spawn external Web Workers
    if (typeof globalThis !== "undefined") {
      globalThis.pdfjsWorker = pdfjsWorker;
    }

    const arrayBuffer = await file.arrayBuffer();
    const typedArray = new Uint8Array(arrayBuffer);

    // Load PDF document
    loadingTask = pdfjsLib.getDocument({
      data: typedArray,
      useSystemFonts: true,
      isEvalSupported: false,
      useWorkerFetch: false,
    });

    // 20-second timeout guard to ensure it never hangs the UI on corrupt/locked documents
    const TIMEOUT_MS = 20000;
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(
        () =>
          reject(
            new Error(
              "PDF conversion timed out. The file may be corrupted or contain unsupported streams.",
            ),
          ),
        TIMEOUT_MS,
      ),
    );

    const pdf = await Promise.race([loadingTask.promise, timeoutPromise]);

    let fullText = "";

    // Extract text from each page
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();

      const pageText = textContent.items
        .map((item) => item.str)
        .join(" ")
        .trim();

      if (pageText) {
        fullText += pageText + "\n\n";
      }
    }

    // Basic cleanup
    fullText = fullText
      .replace(/\n{3,}/g, "\n\n") // Remove excessive line breaks
      .trim();

    // If PDF contains no extractable text (e.g. CAD drawings, blueprints, scanned images)
    if (!fullText) {
      const baseName =
        file.name && typeof file.name === "string"
          ? file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ")
          : "PDF Document";
      const pageStr = `${pdf.numPages} page${pdf.numPages > 1 ? "s" : ""}`;
      return `# ${baseName}\n\n*This PDF contains no extractable text (${pageStr}). It may consist of scanned images, drawings, or blueprints.*`;
    }

    // Ensure we always return a string
    return String(fullText);
  } catch (error) {
    console.error("PDF conversion failed:", error);
    // Provide helpful error message
    if (error.message?.includes("Worker")) {
      throw new Error(
        "PDF conversion is not available in this environment. Please convert your PDF to a text file or another supported format.",
      );
    }
    throw new Error(`Failed to convert PDF: ${error.message}`);
  } finally {
    if (loadingTask?.destroy) {
      try {
        await loadingTask.destroy();
      } catch {
        // Ignore destruction errors
      }
    }
  }
}

/**
 * Convert RTF to Markdown
 * RTF support is basic - extracts text content only
 *
 * WARNING: This is a simplified RTF parser that uses regex patterns.
 * It may incorrectly strip legitimate content that resembles RTF control codes.
 * For production use, consider a dedicated RTF parsing library.
 * However, RTF is rarely used today, so this basic implementation is acceptable.
 */
async function convertRtf(file) {
  try {
    // For now, just extract plain text from RTF
    // A proper RTF parser would be needed for full support
    const text = await file.text();

    // Basic RTF text extraction (strip RTF control codes)
    // This is a simplified approach - full RTF parsing is complex
    let cleaned = text
      .replace(/\{\\rtf[\d\w]*\s/g, "") // Remove RTF header
      .replace(/\{[^}]*\}/g, "") // Remove RTF groups
      .replace(/\\[a-z]+[\d]*\s?/gi, "") // Remove control words
      .replace(/\n{3,}/g, "\n\n") // Clean up line breaks
      .trim();

    return String(cleaned ?? "");
  } catch (error) {
    console.error("RTF conversion failed:", error);
    throw new Error(`Failed to convert RTF: ${error.message}`);
  }
}

/**
 * Convert a document file to Markdown
 * Main entry point for document conversion
 */
export async function convertDocumentToMarkdown(file) {
  // Validate file object (works with both browser File API and Node.js mock files)
  // We check for required properties and methods rather than instanceof File
  // to support testing environments and different File implementations
  if (!file || typeof file !== "object" || !file.name || !file.type) {
    throw new Error("Invalid file object");
  }

  // Verify file has required methods
  if (
    typeof file.text !== "function" &&
    typeof file.arrayBuffer !== "function"
  ) {
    throw new Error("File object must have text() or arrayBuffer() method");
  }

  const converter = detectConverter(file);

  if (!converter) {
    throw new Error(
      `Unsupported file format: ${file.type || file.name}. Supported formats: ${getSupportedExtensions().join(", ")}`,
    );
  }

  switch (converter) {
    case "text":
      return await convertText(file);
    case "docx":
      return await convertDocx(file);
    case "html":
      return await convertHtml(file);
    case "pdf":
      return await convertPdf(file);
    case "rtf":
      return await convertRtf(file);
    default:
      throw new Error(`No converter available for: ${converter}`);
  }
}

/**
 * Extract title from document content
 * Looks for the first heading or first line
 */
export function extractDocumentTitle(markdown, filename) {
  // Guard against undefined or non-string markdown inputs
  const md = typeof markdown === "string" ? markdown : "";

  // Try to find first heading
  const headingMatch = md.match(/^#\s+(.+)$/m);
  if (headingMatch) {
    return headingMatch[1].trim();
  }

  // Try first non-empty line
  const lines = md.split("\n");
  const firstLine = lines.find((line) => line.trim());

  if (firstLine) {
    const cleanLine = firstLine.trim();
    // Only use as title if it's not too long and not a markdown symbol
    if (
      cleanLine.length > 0 &&
      cleanLine.length < MAX_TITLE_LENGTH &&
      !/^[#*\-_`>]+$/.test(cleanLine)
    ) {
      // Strip leading markdown symbols and trailing emphasis characters
      return cleanLine
        .replace(/^[#*\-_]+\s*/, "")
        .replace(/[*_]+$/, "")
        .trim();
    }
  }

  // Fallback to filename without extension (if provided) or a safe 'Untitled'
  if (typeof filename === "string" && filename.trim().length > 0) {
    return filename.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ");
  }

  return "Untitled";
}

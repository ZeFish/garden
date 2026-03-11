/**
 * IMAGE UPLOAD HANDLER FOR STANDARD EDITOR
 *
 * Handles drag & drop and paste image uploads with:
 * - Instant visual feedback (blurred preview)
 * - Background upload to R2 via API
 * - Automatic markdown insertion
 * - Live preview rendering
 */

import { EditorView } from "@codemirror/view";
import { actions } from "astro:actions";

/**
 * Uploads image to server and returns the URL
 */
async function uploadImage(file, noteId) {
  try {
    console.log("uploadImage: Starting upload", { fileName: file.name, fileSize: file.size, fileType: file.type, noteId });

    // Create FormData for the action
    const formData = new FormData();
    formData.append("file", file);
    formData.append("noteId", noteId);

    console.log("uploadImage: FormData created, calling action");

    // Call the Astro action with FormData
    const result = await actions.uploadImage(formData);

    console.log("uploadImage: Action response received", result);

    if (!result || typeof result !== "object") {
      throw new Error("Invalid response from upload action");
    }

    if (result.data && !result.data.success) {
      throw new Error(result.data.error || "Upload failed");
    }

    if (!result.data?.url) {
      throw new Error("No URL in response: " + JSON.stringify(result));
    }

    console.log("uploadImage: Success", result.data.url);
    return result.data.url;
  } catch (error) {
    console.error("Image upload error:", error);
    throw error;
  }
}

/**
 * Handles image drop or paste events
 */
export function handleImageUpload(view, files, position, noteId = "temp-default") {
  if (!files || files.length === 0) return false;

  // Filter for image files only
  const imageFiles = Array.from(files).filter((file) =>
    file.type.startsWith("image/"),
  );

  if (imageFiles.length === 0) return false;

  imageFiles.forEach(async (file) => {
    const fileName = file.name;
    const placeholderText = `![Uploading ${fileName}...]()`;

    // Insert placeholder immediately
    const insertPos =
      position !== undefined ? position : view.state.selection.main.head;
    view.dispatch({
      changes: { from: insertPos, insert: placeholderText + "\n\n" },
    });

    try {
      // Upload the image in the background
      const url = await uploadImage(file, noteId);

      // Replace placeholder with actual image markdown
      const doc = view.state.doc.toString();
      const placeholderIndex = doc.indexOf(placeholderText);

      if (placeholderIndex !== -1) {
        const altText = fileName.replace(/\.[^/.]+$/, ""); // Remove extension
        const imageMarkdown = `![${altText}](${url})`;

        view.dispatch({
          changes: {
            from: placeholderIndex,
            to: placeholderIndex + placeholderText.length,
            insert: imageMarkdown,
          },
        });

        // Show success toast
        window.dispatchEvent(
          new CustomEvent("toast", {
            detail: {
              message: "Image uploaded successfully!",
              type: "success",
            },
          }),
        );
      }
    } catch (error) {
      console.error("Upload failed:", error);

      // Replace placeholder with error message
      const doc = view.state.doc.toString();
      const placeholderIndex = doc.indexOf(placeholderText);

      if (placeholderIndex !== -1) {
        const errorText = `![Upload failed: ${fileName}]()`;
        view.dispatch({
          changes: {
            from: placeholderIndex,
            to: placeholderIndex + placeholderText.length,
            insert: errorText,
          },
        });
      }

      window.dispatchEvent(
        new CustomEvent("toast", {
          detail: { message: `Upload failed: ${error.message}`, type: "error" },
        }),
      );
    }
  });

  return true;
}

/**
 * Create image upload extensions with optional noteId
 */
export function createImageUploadExtension(noteId = "temp-default") {
  const imageDropExtension = EditorView.domEventHandlers({
    drop(event, view) {
      if (!event.dataTransfer?.files) return false;

      const files = event.dataTransfer.files;
      const coords = view.posAtCoords({ x: event.clientX, y: event.clientY });

      if (coords && handleImageUpload(view, files, coords.pos, noteId)) {
        event.preventDefault();
        return true;
      }

      return false;
    },

    dragover(event) {
      // Prevent default to allow drop
      event.preventDefault();
    },
  });

  const imagePasteExtension = EditorView.domEventHandlers({
    paste(event, view) {
      if (!event.clipboardData?.files) return false;

      const files = event.clipboardData.files;

      if (handleImageUpload(view, files, undefined, noteId)) {
        event.preventDefault();
        return true;
      }

      return false;
    },
  });

  return [imageDropExtension, imagePasteExtension];
}

/**
 * Default extension for image upload (no noteId)
 */
export const imageUploadExtension = createImageUploadExtension();

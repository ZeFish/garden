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

/**
 * Uploads image to server and returns the URL
 */
async function uploadImage(file) {
  const formData = new FormData();
  formData.append("image", file);

  try {
    const response = await fetch("/api/upload-image", {
      method: "POST",
      body: formData,
      credentials: "same-origin",
    });

    if (!response.ok) {
      throw new Error(`Upload failed: ${response.statusText}`);
    }

    const data = await response.json();

    if (!data.success) {
      throw new Error(data.error || "Upload failed");
    }

    return data.url;
  } catch (error) {
    console.error("Image upload error:", error);
    throw error;
  }
}

/**
 * Handles image drop or paste events
 */
export function handleImageUpload(view, files, position) {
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
      const url = await uploadImage(file);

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
 * Extension for drag and drop image upload
 */
export const imageDropExtension = EditorView.domEventHandlers({
  drop(event, view) {
    if (!event.dataTransfer?.files) return false;

    const files = event.dataTransfer.files;
    const coords = view.posAtCoords({ x: event.clientX, y: event.clientY });

    if (coords && handleImageUpload(view, files, coords.pos)) {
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

/**
 * Extension for paste image upload
 */
export const imagePasteExtension = EditorView.domEventHandlers({
  paste(event, view) {
    if (!event.clipboardData?.files) return false;

    const files = event.clipboardData.files;

    if (handleImageUpload(view, files)) {
      event.preventDefault();
      return true;
    }

    return false;
  },
});

/**
 * Combined extension for all image upload features
 */
export const imageUploadExtension = [imageDropExtension, imagePasteExtension];

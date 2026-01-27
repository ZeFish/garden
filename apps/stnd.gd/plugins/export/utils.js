/**
 * Export Module (Spore Utilities)
 * Handles exporting notes and gardens as ZIP files with attachments
 */

import { zipSync, strToU8 } from "fflate";
import Log from "@stnd/log";
import {
    sanitizeFilename,
    makeUniqueFilename,
} from "@stnd/utils";

const log = Log({ scope: "export" });

/**
 * Create a ZIP file containing a single note with its attachments
 * @param {object} note - Note object with { title: string, content: string }
 * @param {Array<{id: string, filename: string, content_type: string}>} attachments - Array of attachment objects
 * @param {(id: string) => Promise<Blob>} fetchAttachment - Async function to fetch attachment blob by ID
 * @returns {Promise<Blob>} ZIP file as blob
 */
export async function exportNoteWithAttachments(
    note,
    attachments,
    fetchAttachment,
) {
    const files = {};

    const title = note.title || "untitled";
    const content = note.content || "";

    // Add the markdown file
    const safeFilename = sanitizeFilename(title);
    files[`${safeFilename}.md`] = strToU8(content);

    // Add attachments if any
    if (attachments && attachments.length > 0) {
        for (const attachment of attachments) {
            try {
                const blob = await fetchAttachment(attachment.id);
                if (blob) {
                    // Extract just the filename from the full path
                    const filename =
                        attachment.filename || attachment.id.split("/").pop();
                    const arrayBuffer = await blob.arrayBuffer();
                    files[`attachments/${filename}`] = new Uint8Array(arrayBuffer);
                    log.info(`Added attachment: ${filename}`);
                }
            } catch (error) {
                log.error(`Failed to fetch attachment ${attachment.id}:`, error);
                // Continue with other attachments even if one fails
            }
        }
    }

    // Generate ZIP blob
    const zipped = zipSync(files, { level: 6 });
    const zipBlob = new Blob([zipped], { type: "application/zip" });

    log.info(
        `Exported note "${title}" with ${attachments?.length || 0} attachments`,
    );

    return zipBlob;
}

/**
 * Create a ZIP file containing all notes in a garden with their attachments
 * @param {Array<{nano_id: string, title?: string, slug?: string}>} notes - Array of note objects
 * @param {(note: object) => Promise<string>} fetchNoteContent - Async function to fetch note content from R2
 * @param {(nanoId: string) => Promise<Array>} fetchNoteAttachments - Async function to fetch attachments for a note
 * @param {(id: string) => Promise<Blob>} fetchAttachment - Async function to fetch attachment blob by ID
 * @returns {Promise<Blob>} ZIP file as blob
 */
export async function exportGarden(
    notes,
    fetchNoteContent,
    fetchNoteAttachments,
    fetchAttachment,
) {
    const files = {};

    log.info(`Exporting garden with ${notes.length} notes`);

    for (const note of notes) {
        try {
            // Fetch full content (might be in R2)
            const content = await fetchNoteContent(note);
            const attachments = await fetchNoteAttachments(note.nano_id);

            const title = note.title || note.slug || note.nano_id;
            const safeFilename = sanitizeFilename(title);

            if (attachments && attachments.length > 0) {
                // Note with attachments: create a folder
                files[`${safeFilename}/${safeFilename}.md`] = strToU8(content);

                for (const attachment of attachments) {
                    try {
                        const blob = await fetchAttachment(attachment.id);
                        if (blob) {
                            const filename =
                                attachment.filename || attachment.id.split("/").pop();
                            const arrayBuffer = await blob.arrayBuffer();
                            files[`${safeFilename}/attachments/${filename}`] = new Uint8Array(arrayBuffer);
                        }
                    } catch (error) {
                        log.error(`Failed to fetch attachment ${attachment.id}:`, error);
                    }
                }

                log.info(
                    `Added note with attachments: ${safeFilename} (${attachments.length} files)`,
                );
            } else {
                // Note without attachments: add to root
                files[`${safeFilename}.md`] = strToU8(content);
                log.info(`Added note: ${safeFilename}`);
            }
        } catch (error) {
            log.error(`Failed to export note ${note.nano_id}:`, error);
            // Continue with other notes even if one fails
        }
    }

    // Generate ZIP blob
    const zipped = zipSync(files, { level: 6 });
    const zipBlob = new Blob([zipped], { type: "application/zip" });

    log.info(`Garden export complete: ${notes.length} notes exported`);

    return zipBlob;
}

export {
    sanitizeFilename,
    makeUniqueFilename,
} from "@stnd/utils";

/**
 * Trigger browser download of a blob
 * @param {Blob} blob - File blob to download
 * @param {string} filename - Suggested filename
 */
export function downloadBlob(blob, filename) {
    if (typeof window === "undefined" || typeof document === "undefined") {
        log.warn("downloadBlob can only be used in browser environment");
        return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    log.info(
        `Download triggered: ${filename} (${(blob.size / 1024).toFixed(2)} KB)`,
    );
}

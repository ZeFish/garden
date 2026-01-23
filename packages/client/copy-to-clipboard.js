/**
 * Browser Utility: Copy to Clipboard
 * Copies text to clipboard with fallback for non-secure contexts
 * @param {string} text - Text to copy
 * @returns {Promise<boolean>} Success status
 */
export const copyToClipboard = async (text) => {
    if (typeof window === "undefined") return false;

    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            return true;
        } else {
            // Fallback for non-secure contexts
            const textArea = document.createElement("textarea");
            textArea.value = text;
            textArea.style.position = "fixed";
            textArea.style.left = "-999999px";
            textArea.style.top = "-999999px";
            document.body.appendChild(textArea);
            textArea.focus();
            textArea.select();

            try {
                const success = document.execCommand("copy");
                textArea.remove();
                return success;
            } catch (err) {
                textArea.remove();
                return false;
            }
        }
    } catch (err) {
        return false;
    }
};

export default copyToClipboard;

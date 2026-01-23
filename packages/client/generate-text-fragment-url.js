/**
 * Browser Utility: Generate Text Fragment URL
 * Generates a Text Fragment URL for the current selection
 * @see https://developer.mozilla.org/en-US/docs/Web/Text_fragments
 * @param {Selection|null} selection - Browser selection object
 * @returns {string|null} - URL with text fragment, or null if invalid
 */
export function generateTextFragmentUrl(selection = null) {
    if (typeof window === "undefined") return null;
    const sel = selection || window.getSelection();

    if (!sel || sel.isCollapsed || !sel.toString().trim()) {
        return null;
    }

    const selectedText = sel.toString().trim();
    const maxLength = 250;
    let textFragment = selectedText;

    if (textFragment.length > maxLength) {
        const prefix = textFragment.substring(0, 50).trim();
        const suffix = textFragment.substring(textFragment.length - 50).trim();
        textFragment = `${prefix},${suffix}`;
    }

    const encodedFragment = encodeURIComponent(textFragment);
    const baseUrl = window.location.href.split('#')[0];
    const fragmentUrl = `${baseUrl}#:~:text=${encodedFragment}`;

    return fragmentUrl;
}

export default generateTextFragmentUrl;

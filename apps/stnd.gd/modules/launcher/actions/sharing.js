/**
 * Sharing actions bundle for Launcher
 * Provides copy-link and text fragment actions as spore-owned commands.
 */

import Log from "@stnd/log";
import { generateTextFragmentUrl } from "@stnd/client/generate-text-fragment-url";

const log = Log({ scope: "LauncherSharing" });

async function copyPageLink() {
  try {
    const url = window.location.href.split("#")[0];
    await navigator.clipboard.writeText(url);
    log.info("Page link copied:", url);
    window.toast.success("Link copied to clipboard");
  } catch (error) {
    log.error("Failed to copy page link:", error);
    window.toast.error("Failed to copy link");
  }
}

async function copyHighlightLink() {
  const fragmentUrl = generateTextFragmentUrl();

  if (!fragmentUrl) {
    log.warn("No valid selection to create fragment link");
    window.toast.warning("Please select some text first");
    return;
  }

  try {
    await navigator.clipboard.writeText(fragmentUrl);
    log.info("Text fragment link copied:", fragmentUrl);
    window.toast.success("Link to highlight copied to clipboard");
  } catch (error) {
    log.error("Failed to copy text fragment link:", error);
    window.toast.error("Failed to copy link");
  }
}

const sharingActions = [
  {
    trigger: "::copy-link",
    meta: {
      title: "Copy Link",
      desc: "Copy link to this page",
      icon: "ph:link",
    },
    action: () => {
      copyPageLink();
    },
  },
  {
    trigger: "::highlight",
    meta: {
      title: "Copy Link to Highlight",
      desc: "Create a link to selected text (Text Fragment)",
      icon: "ph:text-highlight",
    },
    action: () => {
      copyHighlightLink();
    },
  },
];

export default sharingActions;

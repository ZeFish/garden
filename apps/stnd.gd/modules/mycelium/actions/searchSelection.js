/**
 * Selection action for mycelium: Search Mycelium.
 * Opens the launcher search pre-filled with the highlighted text.
 */
export default {
  filter: (selection) =>
    typeof selection === "string" && selection.trim().length > 0,
  action: async (selection) => {
    const query = selection.trim();
    if (!query) return;
    const { palette } = await import("@stnd/launcher");
    palette.update((p) => ({
      ...p,
      open: true,
      view: "search",
      query,
      dynamicSize: null,
    }));
  },
};

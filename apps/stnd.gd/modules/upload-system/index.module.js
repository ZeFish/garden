/**
 * Upload System Module
 *
 * Global drag and drop zone for file uploads.
 */
export default {
  id: "upload-system",
  name: "Upload System",
  description: "Global drag and drop zone for file uploads.",
  status: "enabled",
  hooks: {
    "stnd:client": [
      {
        ui: "./GlobalDropZone.svelte",
        meta: {
          "client:load": true,
          // Uploading belongs to running the app, not reading a publication —
          // see apps/stnd.gd/modules/core/layouts/Base.astro for what sets this.
          scope: "garden",
        },
      },
    ],
  },
  // Actions
  actions: "./actions.ts",
};

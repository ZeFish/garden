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
        },
      },
    ],
  },
  // Actions
  actions: "./actions.ts",
};

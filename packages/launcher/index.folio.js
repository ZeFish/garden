/**
 * @stnd/launcher Plugin Manifest
 * 
 * Provides the core launcher engine and UI hooks.
 */

export default {
    id: "launcher",
    name: "Launcher",
    description: "Standard Garden Universal Launcher Engine",

    // Register the core views and actions
    hooks: {
        "launcher:action": [
            {
                action: "./actions/navigation.js",
                meta: { label: "Core Navigation" }
            }
        ]
    },

    // Export the UI component for apps to import
    // (Optional: we could also inject it automatically into a hook zone if we had a "body:end" hook)
    components: {
        // If we want to allow other plugins to inject into the launcher itself
        // "launcher:overlay": [ ... ]
    }
};

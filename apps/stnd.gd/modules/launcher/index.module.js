/**
 * Launcher Module
 *
 * The universal control interface for Standard Garden.
 */

export default {
  id: "launcher",
  name: "Launcher",
  description: "Standard Garden OS Launcher",
  dependencies: ["stnd::launcher"],

  store: {
    search: "./search.js#searchNotes",
    askPrompt: "./ask-prompt.js#buildAskPrompt",
  },
  hooks: {
    "launcher:view": [
      {
        trigger: "::account-settings",
        component: "./views/AccountSettingsView.svelte",
        meta: {
          title: "Account Settings",
          desc: "Manage garden parameters, subscription and custom domain",
          icon: "settings",
          size: { width: "large", height: "large" },
          context: "garden",
        },
      },
      {
        trigger: "::settings",
        component: "./views/AccountSettingsView.svelte",
        meta: {
          title: "Garden Settings & Preferences",
          desc: "Garden parameters, appearance, domain, and account settings",
          icon: "settings",
          size: { width: "large", height: "large" },
          context: "garden",
        },
      },
      {
        // Not gated — a reader-domain owner whose session lapsed still needs
        // one way back into their own account from their own site.
        trigger: "::login",
        component: "./views/LoginView.svelte",
        meta: {
          title: "Login / Register",
          desc: "Open authentication view",
          icon: "login",
          size: { width: "standard", height: "large" },
          requireGuest: true,
          override: true,
        },
      },
      {
        trigger: "::share",
        component: "./views/ShareView.svelte",
        meta: {
          title: "Share Note",
          desc: "Get shareable links for this note",
          icon: "share",
          size: { width: "standard", height: "standard" },
          context: "note",
        },
      },
      {
        trigger: "::api",
        component: "./views/AccountSettingsView.svelte",
        meta: {
          title: "API Key & Obsidian",
          desc: "View your personal API key and Obsidian sync",
          icon: "key",
          size: { width: "large", height: "large" },
          context: "garden",
        },
      },
      {
        trigger: "::my-notes",
        component: "./views/MyNotesView.svelte",
        meta: {
          title: "My Notes",
          desc: "Manage your published notes",
          icon: "ph:notebook",
          size: { width: "large", height: "large" },
          requireAuth: true,
          context: "garden",
        },
      },
      {
        // Gating the trigger only stops "::welcome" from being explicitly
        // invoked from the palette on a personal domain — it's still the
        // always-on default screen (see Launcher.svelte's fallback to
        // registryState.views["::welcome"]), which is why WelcomeView.svelte
        // does its own isPersonal filtering on the paths it renders.
        trigger: "::welcome",
        component: "./views/WelcomeView.svelte",
        meta: {
          title: "Welcome",
          desc: "Original welcome screen",
          icon: "home",
          size: { width: "standard", height: "standard" },
          context: "garden",
        },
      },
      {
        trigger: "::help",
        component: "./views/FieldGuide.svelte",
        meta: {
          title: "Field Guide",
          desc: "The essential guide to the garden's soul and utility",
          icon: "ph:book-open",
          size: { width: "standard", height: "large" },
          context: "garden",
        },
      },
      {
        trigger: "::moderator",
        component: "./views/ModeratorView.svelte",
        meta: {
          title: "Moderator Panel",
          desc: "Garden oversight and moderation tools",
          icon: "admin",
          size: { width: "large", height: "large" },
          requireRole: ["moderator", "admin"],
          context: "garden",
        },
      },
      {
        trigger: "::first-time",
        component: "./views/FirstTimeView.svelte",
        meta: {
          title: "Welcome to the Garden",
          desc: "First time experience for new anonymous users",
          icon: "ph:plant",
          size: { width: "standard", height: "standard" },
          context: "garden",
        },
      },
      {
        trigger: "::ask",
        component: "./views/AskView.svelte",
        meta: {
          title: "Hyphe",
          desc: "Ask Hyphe to search and converse with your garden",
          icon: "ph:sparkle",
          size: { width: "standard", height: "large" },
        },
      },
    ],
    "launcher:action": [
      {
        action: "./actions/navigation.js",
        meta: { label: "Navigation" },
      },
      {
        action: "./actions/colormodes.js",
        meta: { label: "Color Modes" },
      },
      // Temporarily disabled language switching commands
      // {
      //   action: "./actions/languages.js",
      //   meta: { label: "Languages" },
      // },
      {
        action: "./actions/editor.js",
        meta: { label: "Editor" },
      },
      {
        action: "./actions/notes.js",
        meta: { label: "Notes" },
      },
      {
        action: "./actions/system.js",
        meta: { label: "System" },
      },
      {
        action: "./actions/debug.js",
        meta: { label: "Debug" },
      },
      {
        action: "./actions/sharing.js",
        meta: { label: "Sharing" },
      },
    ],
  },
};

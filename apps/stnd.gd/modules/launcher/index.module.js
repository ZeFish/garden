/**
 * Launcher Folio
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
  },
  hooks: {
    "launcher:view": [
      {
        trigger: "::account-settings",
        component: "./views/AccountSettingsView.svelte",
        meta: {
          title: "Account Settings",
          desc: "Manage subscription and custom domain",
          icon: "settings",
          size: { width: "standard", height: "large" },
        },
      },
      {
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
        },
      },
      {
        trigger: "::api",
        component: "./views/ApiView.svelte",
        meta: {
          title: "API Key",
          desc: "View your personal API key",
          icon: "key",
          size: { width: "standard", height: "standard" },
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
        },
      },
      {
        trigger: "::welcome",
        component: "./views/WelcomeView.svelte",
        meta: {
          title: "Welcome",
          desc: "Original welcome screen",
          icon: "home",
          size: { width: "standard", height: "standard" },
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
        },
      },
      {
        trigger: "::ask",
        component: "./views/AskView.svelte",
        meta: {
          title: "IA du Jardin",
          desc: "Discutez sémantiquement avec votre jardin de notes",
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
      {
        action: "./actions/languages.js",
        meta: { label: "Languages" },
      },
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

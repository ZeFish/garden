/**
 * Launcher Plugin
 *
 * The universal control interface for Standard Garden.
 */

export default {
  id: "launcher",
  name: "Launcher",
  description: "Standard Garden OS Launcher",
  // Map @launcher to this directory
  aliases: {
    "@launcher": ".",
  },
  hooks: {
    "launcher:view": [
      {
        trigger: "::share",
        component: "./views/ShareView.svelte",
        meta: {
          title: "Share Note",
          desc: "Get shareable links for this note",
          icon: "share",
          size: { width: "compact", height: "small" },
        },
      },
      {
        trigger: "::api",
        component: "./views/ApiView.svelte",
        meta: {
          title: "API Key",
          desc: "View your personal API key",
          icon: "key",
          size: { width: "compact", height: "small" },
        },
      },
      {
        trigger: "::login",
        component: "./views/LoginView.svelte",
        meta: {
          title: "Login",
          desc: "Open login view",
          icon: "ph:sign-in",
          size: { width: "standard", height: "standard" },
        },
      },
      {
        trigger: "::soul",
        component: "./views/SoulView.svelte",
        meta: {
          title: "The Soul",
          desc: "Identity, boundaries, and essence",
          icon: "ph:ghost",
          size: { width: "compact", height: "small" },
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
          size: { width: "standard", height: "standard" },
        },
      },
      {
        trigger: "::midcentury",
        component: "./views/MidcenturyView.svelte",
        meta: {
          title: "Midcentury Garden",
          desc: "Generative organic art view",
          icon: "ph:flower",
          size: { width: "standard", height: "standard" },
        },
      },
      {
        trigger: "::molds",
        component: "./views/Molds.svelte",
        meta: {
          title: "Slime Molds",
          desc: "Physarum polycephalum simulation",
          icon: "ph:virus",
          size: { width: "standard", height: "standard" },
        },
      },
      {
        trigger: "::moderator",
        component: "./views/ModeratorView.svelte",
        meta: {
          title: "Moderator Panel",
          desc: "Garden oversight and moderation tools",
          icon: "ph:shield-check",
          size: { width: "standard", height: "standard" },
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
          size: { width: "standard", height: "tall" },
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

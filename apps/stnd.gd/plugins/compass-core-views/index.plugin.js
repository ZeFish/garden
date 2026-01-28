/**
 * Core Launcher Views Plugin
 *
 * Moves the built-in launcher views into the plugin system via extensions.
 * Each entry registers a view under the `launcher:view` zone.
 */

export default {
  id: "launcher-core-views",
  name: "Launcher Core Views",
  description: "Built-in views for the Launcher command palette.",
  components: {
    "launcher:view": [
      {
        trigger: "::share",
        component: "../compass/views/ShareView.svelte",
        meta: {
          title: "Share Note",
          desc: "Get shareable links for this note",
          icon: "share",
          size: { width: "compact", height: "small" },
        },
      },
      {
        trigger: "::api",
        component: "../compass/views/ApiView.svelte",
        meta: {
          title: "API Key",
          desc: "View your personal API key",
          icon: "key",
          size: { width: "compact", height: "small" },
        },
      },
      {
        trigger: "::login",
        component: "../compass/views/LoginView.svelte",
        meta: {
          title: "Login",
          desc: "Open login view",
          icon: "ph:sign-in",
          size: { width: "standard", height: "standard" },
        },
      },
      {
        trigger: "::soul",
        component: "../compass/views/SoulView.svelte",
        meta: {
          title: "The Soul",
          desc: "Identity, boundaries, and essence",
          icon: "ph:ghost",
          size: { width: "compact", height: "small" },
        },
      },
      {
        trigger: "::welcome",
        component: "../compass/views/WelcomeView.svelte",
        meta: {
          title: "Welcome",
          desc: "Original welcome screen",
          icon: "home",
          size: { width: "standard", height: "standard" },
        },
      },
      {
        trigger: "::help",
        component: "../compass/views/FieldGuide.svelte",
        meta: {
          title: "Field Guide",
          desc: "The essential guide to the garden's soul and utility",
          icon: "ph:book-open",
          size: { width: "standard", height: "standard" },
        },
      },
      {
        trigger: "::midcentury",
        component: "../compass/views/MidcenturyView.svelte",
        meta: {
          title: "Midcentury Garden",
          desc: "Generative organic art view",
          icon: "ph:flower",
          size: { width: "standard", height: "standard" },
        },
      },
      {
        trigger: "::molds",
        component: "../compass/views/Molds.svelte",
        meta: {
          title: "Slime Molds",
          desc: "Physarum polycephalum simulation",
          icon: "ph:virus",
          size: { width: "standard", height: "standard" },
        },
      },
      {
        trigger: "::moderator",
        component: "../compass/views/ModeratorView.svelte",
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
        component: "../compass/views/FirstTimeView.svelte",
        meta: {
          title: "Welcome to the Garden",
          desc: "First time experience for new anonymous users",
          icon: "ph:plant",
          size: { width: "standard", height: "tall" },
        },
      },
    ],
  },
};

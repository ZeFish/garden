/**
 * Navigation actions bundle for Launcher
 * Provides route shortcuts as spore-owned actions.
 */

import { navigate } from "astro:transitions/client";

const navigationCommands = [
  {
    trigger: "::home",
    meta: {
      title: "Home",
      desc: "Return to the root",
      icon: "home",
    },
    action: () => navigate("/"),
  },
  {
    trigger: "::mycelium",
    meta: {
      title: "Mycelium",
      desc: "Discover connections across gardens",
      icon: "ph:graph",
      // Cross-garden discovery is a standard.garden product feature, not
      // something this reader's own publication offers.
      context: "garden",
    },
    action: () => navigate("/mycelium"),
  },
  {
    trigger: "::daily",
    meta: {
      title: "Daily",
      desc: "Today's inspiration",
      icon: "ph:calendar",
      context: "garden",
    },
    action: () => navigate("/daily"),
  },
  {
    trigger: "::random",
    meta: {
      title: "Random",
      desc: "I'm Feeling Lucky",
      icon: "ph:shuffle",
      context: "garden",
    },
    action: () => navigate("/random"),
  },
  {
    trigger: "::standard",
    meta: {
      title: "Standard",
      desc: "The manifesto",
      icon: "ph:scroll",
      // Marketing for the framework itself — out of place on someone's own site.
      context: "garden",
    },
    action: () => navigate("/standard"),
  },
  {
    trigger: "::documentations",
    meta: {
      title: "Documentations",
      desc: "Documentations",
      icon: "ph:books",
      context: "garden",
    },
    action: () => navigate("/standard"),
  },
  {
    trigger: "::guide",
    meta: {
      title: "Guide",
      desc: "Documentation and operating instructions",
      icon: "ph:book-open",
      context: "garden",
    },
    action: () => navigate("/guide"),
  },
];

export default navigationCommands;

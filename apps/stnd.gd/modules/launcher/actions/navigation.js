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
      icon: "mycelium",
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
      icon: "daily",
      context: "garden",
    },
    action: () => navigate("/daily"),
  },
  {
    trigger: "::random",
    meta: {
      title: "Random",
      desc: "I'm Feeling Lucky",
      icon: "mycelium",
      context: "garden",
    },
    action: () => navigate("/random"),
  },
  {
    trigger: "::standard",
    meta: {
      title: "Standard",
      desc: "The manifesto",
      icon: "standard",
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
      icon: "standard",
      context: "garden",
    },
    action: () => navigate("/standard"),
  },
  {
    trigger: "::manual",
    meta: {
      title: "The Manual",
      desc: "Documentation and operating instructions",
      icon: "book",
      context: "garden",
    },
    action: () => navigate("/manual"),
  },
];

export default navigationCommands;

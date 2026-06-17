/**
 * Launcher action for the Continuity module: ::resume → jump to /resume (the
 * last-visited page). Registered via the manifest's hooks["launcher:action"].
 */
const resumeCommands = [
  {
    trigger: "::resume",
    meta: {
      title: "Resume Last Page",
      desc: "Jump back to your last visited page",
      icon: "ph:arrow-u-up-left",
    },
    action: () => {
      window.location.href = "/resume";
    },
  },
];

export default resumeCommands;

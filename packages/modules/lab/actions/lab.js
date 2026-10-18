/**
 * Design Lab Launcher Actions
 *
 * Exposes `::lab` in the command palette to open and pin the Standard Design Lab.
 */
const labActions = [
  {
    trigger: "::lab",
    meta: {
      title: "Design Lab",
      desc: "Inspecteur de design, tokens CSS et thèmes",
      icon: "robot",
    },
    action: () => {
      if (typeof window !== "undefined") {
        const lab = window.StandardLab;
        if (lab && typeof lab.open === "function") {
          lab.open();
          if (typeof lab.pin === "function") lab.pin();
        } else {
          let tries = 0;
          const timer = setInterval(() => {
            const l = window.StandardLab;
            if (l && typeof l.open === "function") {
              l.open();
              if (typeof l.pin === "function") l.pin();
              clearInterval(timer);
            } else if (++tries > 30) {
              clearInterval(timer);
            }
          }, 50);
        }
      }
    },
  },
];

export default labActions;

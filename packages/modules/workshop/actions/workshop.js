/**
 * Design Workshop Launcher Actions
 *
 * Exposes `::workshop` in the command palette to open and pin the Standard Design Workshop.
 */
const workshopActions = [
  {
    trigger: "::workshop",
    meta: {
      title: "Design Workshop",
      desc: "Design inspector, CSS tokens, and themes",
      icon: "workshop",
    },
    action: () => {
      if (typeof window !== "undefined") {
        const workshop = window.StandardWorkshop;
        if (workshop && typeof workshop.open === "function") {
          workshop.open();
          if (typeof workshop.pin === "function") workshop.pin();
        } else {
          let tries = 0;
          const timer = setInterval(() => {
            const l = window.StandardWorkshop;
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

export default workshopActions;

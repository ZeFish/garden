/**
 * Core navigation actions for the @stnd/launcher
 */

export default [
    {
        trigger: "::home",
        meta: {
            title: "Go Home",
            desc: "Return to the garden entrance",
            icon: "home"
        },
        action: () => {
            import("astro:transitions/client").then(m => m.navigate("/"));
        }
    },
    {
        trigger: "::back",
        meta: {
            title: "Go Back",
            desc: "Return to previous page",
            icon: "back"
        },
        action: () => {
            window.history.back();
        }
    }
];

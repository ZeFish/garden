/**
 * Stripe Module Manifest
 *
 * Exposes a Stripe integration module for commerce and formations.
 * Includes a mock purchase service to unlock specific formations during development.
 */
export default {
    id: "stnd-stripe",
    name: "Stnd :: Stripe",
    description: "Commerce Integration and Mock Checkout Service",
    routes: [
        {
            path: "/api/stripe/mock-checkout",
            entrypoint: "./routes/mock-checkout.js",
        },
    ],
    aliases: {
        "@stripe/client": "./client.js",
        "@stripe/components": "./components",
    },
    hooks: {
        "launcher:view": [
            {
                trigger: "::checkout",
                component: "./views/CheckoutView.svelte",
                meta: {
                    title: "Checkout",
                    size: { width: "standard", height: "auto" }
                }
            }
        ]
    }
};

/**
 * Stripe Client
 * Frontend utility to trigger standard checkout (or mock mode)
 */

export const stripeClient = {
    /**
     * Trigger a mock checkout to bypass the real Stripe flow during dev/testing.
     * @param {string} formationSlug - the slug of the product/formation
     */
    async mockCheckout(formationSlug) {
        const res = await fetch("/api/stripe/mock-checkout", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ formationSlug })
        });

        if (!res.ok) {
            const data = await res.json();
            throw new Error(data?.error || "Failed to process mock checkout");
        }

        return await res.json();
    }
};

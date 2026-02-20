<script>
    import { stripeClient } from "@stripe/client";
    import { useSession } from "@account/client";

    let { formationSlug, title = "Mock Buy" } = $props();
    let loading = $state(false);

    // Watch session state to gracefully update UI or conditionally show logic
    const session = useSession();

    async function handleMockBuy() {
        if (!$session?.data?.user) {
            window.toast("You need to login first before buying.", "error");
            return;
        }

        loading = true;
        try {
            await stripeClient.mockCheckout(formationSlug);
            window.toast(`Successfully unlocked: ${formationSlug}`, "success");

            // Forcing a hard reload to fetch fresh access_rights after buying.
            // In a fully reactive setup, we could refetch BetterAuth token/session.
            window.location.reload();
        } catch (e) {
            window.toast(e.message, "error");
        } finally {
            loading = false;
        }
    }
</script>

<button onclick={handleMockBuy} disabled={loading} class="primary">
    {loading ? "Processing..." : title}
</button>

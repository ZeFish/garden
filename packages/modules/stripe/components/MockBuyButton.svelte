<script>
    import { useSession } from "@stnd/account/client";
    import { launcherView } from "@stnd/launcher/launcher";
    import Icon from "@stnd/icon/Icon.svelte";

    let { formationSlug, title = "Mock Buy" } = $props();
    let loading = $state(false);

    // Watch session state to gracefully update UI or conditionally show logic
    const session = useSession();

    async function handleMockBuy() {
        if (!$session?.data?.user) {
            window.toast("You need to login first before buying.", "error");
            window.dispatchEvent(
                new CustomEvent("open-launcher", {
                    detail: { viewTrigger: "::login" },
                }),
            );
            return;
        }

        launcherView("::checkout", {
            slug: formationSlug,
            title: title.replace("Acheter : ", ""),
            price: 97, // Hardcoded demo price
        });
    }
</script>

<button
    onclick={handleMockBuy}
    disabled={loading}
    class="primary shadow-ui flex gap items-center"
>
    <Icon icon="ph:credit-card" />
    <span>{title}</span>
</button>

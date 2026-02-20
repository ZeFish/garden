<script>
    import { stripeClient } from "@stripe/client";
    import { launcherClose } from "@stnd/launcher/launcher";
    import Icon from "@stnd/ui/Icon.svelte";

    let { slug, title = "Formation", price = 97 } = $props();
    let loading = $state(false);
    let success = $state(false);

    // Mock Form State
    let cardName = $state("testtetstsetst");
    let cardNumber = $state("4242 4242 4242 4242");
    let cardExpiry = $state("12/28");
    let cardCvc = $state("123");

    async function handlePayment(e) {
        e.preventDefault();
        loading = true;

        try {
            // Artificial delay for "WOW" effect of payment processing
            await new Promise((r) => setTimeout(r, 1500));

            await stripeClient.mockCheckout(slug);
            success = true;

            window.toast(`Paiement réussi pour : ${title}`, "success");

            // Brief success screen before transition
            setTimeout(() => {
                launcherClose();
                window.location.reload();
            }, 2000);
        } catch (e) {
            window.toast(e.message, "error");
        } finally {
            loading = false;
        }
    }
</script>

<div class="checkout-view rhythm card flex-col" style="align-items: center;">
    {#if !success}
        <header class="flex-between items-start">
            <div>
                <h2 class="h3 mb-0">{title}</h2>
                <p class="small muted">Accès immédiat et à vie</p>
            </div>
            <div class="price-badge h2 accent mb-0">
                {price}$
            </div>
        </header>

        <form onsubmit={handlePayment} class="rhythm">
            <div class="form-group border radius p-3 bg-surface shadow-sm">
                <label
                    for="card-details"
                    class="small bold uppercase muted mb-2 block"
                    >Détails de paiement</label
                >

                <div class="card-input rhythm-xs">
                    <input
                        type="text"
                        placeholder="Nom sur la carte"
                        bind:value={cardName}
                        class="ghost-input w-full"
                        required
                    />
                    <div class="divider"></div>
                    <div class="flex gap items-center">
                        <Icon icon="ph:credit-card" class="muted h4" />
                        <input
                            type="text"
                            bind:value={cardNumber}
                            placeholder="Numéro de carte"
                            class="ghost-input flex-1"
                        />
                    </div>
                    <div class="flex gap">
                        <input
                            type="text"
                            bind:value={cardExpiry}
                            placeholder="MM/AA"
                            class="ghost-input w-24"
                        />
                        <input
                            type="text"
                            bind:value={cardCvc}
                            placeholder="CVC"
                            class="ghost-input w-24"
                        />
                    </div>
                </div>
            </div>

            <button
                type="submit"
                disabled={loading}
                class="primary w-full h-large shadow-ui"
            >
                {#if loading}
                    <Icon icon="ph:circle-notch" class="animate-spin h4" />
                    Traitement...
                {:else}
                    <Icon icon="ph:lock-key" class="h4" />
                    Payer {price}$
                {/if}
            </button>

            <p class="center small muted italic">
                <Icon icon="ph:shield-check" class="inline mb-0" /> Paiement sécurisé
                par Stripe (Mode Test)
            </p>
        </form>
    {:else}
        <div class="success-screen center rhythm py-6">
            <div class="success-icon p-4 bg-success-soft radius-full mb-4">
                <Icon icon="ph:check-circle-fill" class="h1 success" />
            </div>
            <h2 class="h2">Paiement Partout !</h2>
            <p class="muted">
                Votre accès à <strong>{title}</strong> a été activé.
            </p>
            <p class="small italic">Redirection dans quelques secondes...</p>
        </div>
    {/if}
</div>

<style>
    .price-badge {
        font-variant-numeric: tabular-nums;
        font-weight: 800;
        color: var(--color-accent);
    }

    .ghost-input {
        background: transparent;
        border: none;
        outline: none;
        font-size: 1rem;
        padding: 0.5rem 0;
    }

    .ghost-input::placeholder {
        color: var(--color-subtle);
    }

    .divider {
        height: 1px;
        background: var(--color-border);
        margin: 0.25rem 0;
        opacity: 0.5;
    }

    .success-icon {
        display: inline-flex;
        animation: scale-in 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    }

    @keyframes scale-in {
        from {
            transform: scale(0);
            opacity: 0;
        }
        to {
            transform: scale(1);
            opacity: 1;
        }
    }

    :global(.animate-spin) {
        animation: spin 1s linear infinite;
    }

    @keyframes spin {
        from {
            transform: rotate(0deg);
        }
        to {
            transform: rotate(360deg);
        }
    }

    .bg-success-soft {
        background: rgba(var(--color-success-rgb), 0.1);
    }
</style>

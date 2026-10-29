<script>
  /**
   * @component CheckoutView
   * @description The checkout view of the launcher, in test mode: a mock card form, a short
   * processing delay, a success screen, then a page reload so the new access
   * shows.
   *
   * @property {string} slug - The slug of the course being bought.
   * @property {string} [title] - The course title. Defaults to "Course".
   * @property {number} [price] - The price in dollars. Defaults to 97.
   *
   * @example svelte
   * // opened from the launcher
   * launcherView("::checkout", { slug, title, price: 97 })
   */
  import { stripeClient } from "@stripe/client";
  import { launcherClose } from "@stnd/launcher/launcher";
  import Icon from "@stnd/icon/Icon.svelte";

  let { slug, title = "Course", price = 97 } = $props();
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

      window.toast(`Payment successful for: ${title}`, "success");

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

<div class="checkout-view rhythm card flex-col items-center">
  {#if !success}
    <header class="flex-between items-start">
      <div>
        <h2 class="mb-0">{title}</h2>
        <p class="text-sm text-muted">Instant, lifetime access</p>
      </div>
      <div class="badge accent mb-0">
        ${price}
      </div>
    </header>

    <form onsubmit={handlePayment} class="rhythm">
      <div class="card">
        <label for="card-details" class="small bold uppercase muted mb-2 block"
          >Payment details</label
        >

        <div class="card-input rhythm-xs">
          <input
            type="text"
            placeholder="Name on card"
            bind:value={cardName}
            class="ghost-input w-full"
            required
          />
          <div class="divider"></div>
          <div class="flex gap items-center">
            <Icon icon="cart" class="muted h4" />
            <input
              type="text"
              bind:value={cardNumber}
              placeholder="Card number"
              class="ghost-input flex-1"
            />
          </div>
          <div class="flex gap">
            <input
              type="text"
              bind:value={cardExpiry}
              placeholder="MM/YY"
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

      <button type="submit" disabled={loading} class="accent">
        {#if loading}
          <Icon icon="loading" class="animate-spin" />
          Processing…
        {:else}
          <Icon icon="lock" />
          Pay ${price}
        {/if}
      </button>

      <em class="text-center text-sm text-muted">
        <Icon icon="admin" class="inline mb-0" /> Secure payment by Stripe (test mode)
      </em>
    </form>
  {:else}
    <div class="success-screen rhythm">
      <Icon icon="check" class="h-2 w-2" />

      <h2>Payment complete!</h2>
      <p class="text-muted">
        Your access to <strong>{title}</strong> is now active.
      </p>
      <em class="text-sm">Redirection dans quelques secondes...</em>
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
    padding: var(--space-d3) 0;
  }

  .ghost-input::placeholder {
    color: var(--color-subtle);
  }

  .divider {
    height: 1px;
    background: var(--color-border);
    margin: var(--space-d6) 0;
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
    background: color-mix(in srgb, var(--color-success) 10%, transparent);
  }
</style>

<script>
  /**
   * @component MockBuyButton
   * @description A demo "buy" button. It opens the launcher's checkout view for a course, after
   * sending a visitor who is not signed in to the login view first. The price is a
   * hard-coded demo value.
   *
   * @property {string} formationSlug - The slug of the course being bought.
   * @property {string} [title] - The button label and the course title. Defaults to "Mock Buy".
   *
   * @example svelte
   * <MockBuyButton formationSlug="intro" title="Buy: Introduction" />
   */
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
      title,
      price: 97, // Hardcoded demo price
    });
  }
</script>

<button type="button"
  onclick={handleMockBuy}
  disabled={loading}
  class="accent flex-far mx-auto"
>
  <Icon icon="cart" />
  <span>{title}</span>
</button>

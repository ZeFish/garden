<script>
  import { userStore } from "@stnd/account/models/User.js";
  import UserMenu from "@stnd/account/ui/UserMenu.svelte";
  import Icon from "@stnd/ui/Icon.svelte";
  import { onMount } from "svelte";

  let currentUser = $state(null);

  onMount(() => {
    const unsub = userStore.subscribe((v) => {
      currentUser = v;
    });
    return () => unsub();
  });

  let isLoggedIn = $derived(
    currentUser && currentUser.id && currentUser.id !== "anonymous-system-user"
  );
</script>

{#if isLoggedIn}
  <UserMenu user={currentUser}>
    {#if currentUser.role === "admin"}
      <button class="dropdown-item" data-launcher-view="::admin">
        <Icon icon="ph:shield-check-fill" class="secondary" />
        <span>Administration</span>
      </button>
      <div class="dropdown-divider"></div>
    {/if}
  </UserMenu>
{/if}

<script>
  import { userStore } from "@stnd/account/models/User.js";
  import UserMenu from "@stnd/account/ui/UserMenu.svelte";
  import Icon from "@stnd/icon/Icon.svelte";
  import { onMount } from "svelte";

  let { isPersonal = false } = $props();
  let currentUser = $state(null);

  onMount(() => {
    const unsub = userStore.subscribe((v) => {
      currentUser = v;
    });
    return () => unsub();
  });
</script>

{#if currentUser?.id && currentUser?.isAuthenticated}
  <UserMenu user={currentUser}>
    {#if currentUser.role === "admin"}
      <button class="ghost" data-launcher-view="::admin">
        <Icon icon="admin" class="secondary" />
        <span>Administration</span>
      </button>
      <div class="dropdown-divider"></div>
    {/if}
  </UserMenu>
{:else if currentUser !== null && !isPersonal}
  <!-- Hydrated and definitely logged out (null = still hydrating, no flash) -->
  <button class="ghost small" data-launcher-view="::login">Sign in</button>
{/if}

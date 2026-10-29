<script>
  /**
   * @component UserMenu
   * @description The signed-in user's avatar with a menu that opens under the pointer (and
   * closes 300 ms after it leaves). The avatar links to the profile (`/@username`
   * unless `avatarHref` says otherwise) or opens a launcher view. The dropdown
   * shows the person and the items you pass as children, and ends with a sign-out
   * that runs `onLogoutCallback`. Nothing renders without a `user`.
   *
   * @property {{ name?: string, username?: string, email?: string, image?: string }} user - The
   *   signed-in user. Without one the component renders nothing.
   * @property {import('svelte').Snippet} [children] - The menu items shown in the dropdown.
   * @property {() => void} [onLogoutCallback] - Called after sign-out succeeds. Defaults to
   *   reloading the page.
   * @property {string} [avatarHref] - Where the avatar links to. Defaults to `/@username`.
   * @property {string} [avatarLauncherView] - Opens this launcher view when the avatar is
   *   clicked, instead of linking.
   *
   * @example svelte
   * <UserMenu {user}>
   *   <a class="item" href="/settings">Settings</a>
   * </UserMenu>
   */
  import Avatar from "@stnd/art/components/Avatar.svelte";
  import Icon from "@stnd/icon/Icon.svelte";
  import { onMount } from "svelte";
  import { signOut } from "../client.svelte.js";

  let {
    user,
    children,
    onLogoutCallback = () => window.location.reload(),
    avatarHref,
    avatarLauncherView,
  } = $props();

  let isOpen = $state(false);
  let container = $state(null);
  let hoverTimer;

  function handleMouseEnter() {
    clearTimeout(hoverTimer);
    isOpen = true;
  }

  function handleMouseLeave() {
    hoverTimer = setTimeout(() => {
      isOpen = false;
    }, 300);
  }

  onMount(() => {
    const handleOutside = (e) => {
      if (isOpen && container && !container.contains(e.target)) {
        isOpen = false;
      }
    };
    window.addEventListener("click", handleOutside);

    return () => {
      window.removeEventListener("click", handleOutside);
    };
  });

  function toggleMenu(e) {
    e.stopPropagation();
    isOpen = !isOpen;
  }

  async function handleLogout() {
    isOpen = false;
    await signOut({
      fetchOptions: {
        onSuccess: onLogoutCallback,
      },
    });
  }
</script>

{#if user}
  <div
    class="user-avatar-wrapper no-rhytm"
    bind:this={container}
    onmouseenter={handleMouseEnter}
    onmouseleave={handleMouseLeave}
    role="none"
  >
    {#if avatarLauncherView}
      <button type="button"
        data-launcher-view={avatarLauncherView}
        class="user-avatar-trigger no-shadow no-decoration"
        title={user.name || user.username || user.email}
        aria-expanded={isOpen}
        aria-haspopup="true"
        style="background: transparent; border: none; padding: 0;"
      >
        <Avatar
          src={user.image}
          name={user.username || user.name}
          email={user.email}
          size="100%"
          border={false}
          shadow={false}
        />
      </button>
    {:else}
      <a
        href={avatarHref || `/@${user.username}`}
        class="user-avatar-trigger no-shadow no-decoration"
        title={user.name || user.username || user.email}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <Avatar
          src={user.image}
          name={user.username || user.name}
          email={user.email}
          size="100%"
          border={false}
          shadow={false}
        />
      </a>
    {/if}

    {#if isOpen}
      <div class="user-dropdown">
        <div class="dropdown-header">
          <h6 class="name">{user.name || user.username || "User"}</h6>
          <span class="text-2xs mt-trim text-subtle">{user.email}</span>
        </div>

        <div class="dropdown-divider"></div>

        {@render children?.()}

        <button type="button"
          class="ghost"
          data-launcher-view="::account-settings"
          onclick={() => (isOpen = false)}
        >
          <Icon icon="settings" />
          <span>Settings</span>
        </button>

        <button type="button" class="ghost logout" onclick={handleLogout}>
          <Icon icon="logout" />
          <span>Log Out</span>
        </button>
      </div>
    {/if}
  </div>
{/if}

<style>
  .user-avatar-wrapper {
    position: relative;
    display: flex;
  }

  .user-avatar-trigger {
    width: var(--space);
    height: var(--space);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: all var(--transition);

    box-shadow: var(--shadow-lg), var(--shadow), var(--shadow-ring);
    border-radius: 50%;
    overflow: hidden;
    flex-shrink: 0;
    padding: 0 !important;
    margin: 0;
  }

  .user-avatar-trigger:hover {
    transform: translateY(-1px);
    box-shadow: var(--shadow-glow);
    border-color: var(--color-accent);
  }

  .user-dropdown {
    position: absolute;
    top: calc(100% + var(--space-d2));
    font-family: var(--font-interface);
    font-size: var(--scale-d2);
    right: 0;
    width: 200px;
    background: var(--color-surface-overlay);
    border-radius: var(--radius);
    box-shadow: var(--shadow-lift), var(--shadow-raised);
    z-index: var(--z-dropdown);
    padding: var(--space-d2);
    display: flex;
    flex-direction: column;
    gap: var(--space-d8);
    animation: all var(--transition);
  }

  @keyframes slideDown {
    from {
      opacity: 0;
      transform: translateY(-10px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  .dropdown-header {
    display: flex;
    flex-direction: column;
    text-align: center;
  }

  :global(.dropdown-header) {
    font-size: var(--scale-d4);
    margin-top: var(--space-d3);
  }
  :global(.dropdown-header h6) {
    font-weight: var(--font-weight-bold);
    font-size: var(--scale-d2);
    color: var(--color-foreground);
    margin-top: 0;
    margin-bottom: var(--space-d8);
    text-align: center;
  }

  /*:global(.section-title) {
    font-size: var(--scale-d3);
    letter-spacing: 0.05em;
    font-weight: 800;
    color: var(--color-muted);
    margin-inline: auto;
    text-align: center;
    margin-bottom: var(--space-d2);
  }*/

  .dropdown-divider,
  :global(.dropdown-divider) {
    height: 1px;
    background: var(--color-border);
    margin: var(--space-d2) calc(var(--space-d2) * -1);
  }
</style>

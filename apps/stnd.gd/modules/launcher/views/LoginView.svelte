<script>
  /**
   * @component LoginView (Standard Garden)
   * @description Garden's sign-in: the framework's `LoginView` (email code, Google, passkey) with
   * Garden's words, the hand-off for a personal domain, and, for a new account, the step that
   * chooses its username. After the welcome it goes where the person was headed.
   *
   * @property {() => void} close - Closes the launcher.
   * @property {() => void} [back] - Goes back to the previous launcher view.
   */
  import LoginView from "@stnd/account/views/LoginView.svelte";
  import { launcherView } from "@stnd/launcher/launcher";
  import { inject } from "@stnd/store";
  import { continueHandoff } from "@modules/core/client/handoff-return.js";
  import ChooseUsername from "./ChooseUsername.svelte";

  // On a personal domain there are no local accounts: the whole domain is run
  // by Garden, so signing in means signing in on the commons and coming back
  // recognised (see models/ownerHandoff.ts). Every way into this view — the
  // ::login command, the footer button, the settings views — lands here, so
  // this is the one place that has to know.
  const garden = inject("garden", { isPersonal: false });
  const handoffUrl = garden.isPersonal
    ? `${garden.commons}/handoff?to=${encodeURIComponent(window.location.host.split(":")[0])}&next=${encodeURIComponent(window.location.pathname + window.location.search)}`
    : null;
  $effect(() => {
    if (handoffUrl) window.location.href = handoffUrl;
  });

  let { close, back } = $props();

  // A brand-new account lands on the map (::help) so it can find its way. Obsidian and Reveal
  // connect through /connect/[app], so the API key is an advanced feature (::api), not onboarding.
  let registered = false;
  function afterWelcome() {
    // Came from a personal domain's ::login? Go straight back there.
    if (continueHandoff()) return;
    // On /connect/<app> the person is mid-connection: just get out of the way.
    if (registered && !window.location.pathname.startsWith("/connect/")) launcherView("::help");
    else close();
  }
</script>

<div class="rhythm p">
  {#if handoffUrl}
    <div class="text-center rhythm-compact">
      <p>Signing you in on standard.garden…</p>
      <p class="text-muted text-sm"><a href={handoffUrl}>Continue</a></p>
    </div>
  {:else}
    <LoginView
      {close}
      {back}
      providers={["google"]}
      needsMore={(user) => !user.username}
      onDone={afterWelcome}
      labels={{
        title: "Welcome to Standard Garden",
        hint: "No password. We email you a 6-digit code, and your garden is created the first time you sign in.",
      }}
    >
      {#snippet more({ done })}
        <ChooseUsername {done} onRegistered={() => (registered = true)} />
      {/snippet}
    </LoginView>
  {/if}
</div>

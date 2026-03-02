<!--
  IdentityProvider.svelte — App-wide visual identity context.

  Wraps your app (or a section) and provides identity-derived
  CSS variables + context to all child components.

  Usage:
    <IdentityProvider username="marie_chen">
      <Avatar />
      <ArtInput field="email" />
      <ArtButton field="save">Save</ArtButton>
    </IdentityProvider>
-->
<script>
  import { setContext } from "svelte";
  import { createIdentity } from "../lib/identity.js";

  let { username = "guest", children } = $props();

  const identity = $derived(createIdentity(username));

  // Every child component can read this
  setContext("identity", () => identity);
</script>

<div
  class="identity-root"
  style:--identity-hue={identity.baseHue}
  style:--identity-primary={identity.cssVars["--identity-primary"]}
  style:--identity-soft={identity.cssVars["--identity-soft"]}
  style:--identity-accent={identity.cssVars["--identity-accent"]}
  style:--identity-glow={identity.cssVars["--identity-glow"]}
>
  {@render children()}
</div>

<style>
  .identity-root {
    width: 100%;
    height: 100%;
  }
</style>

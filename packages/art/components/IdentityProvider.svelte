<script>
  /**
   * @component IdentityProvider
   * @description The app-wide visual identity. It derives a colour identity from a username and
   * provides it two ways: as `--identity-*` custom properties on its root, and as
   * a context that `Avatar`, `ArtInput`, `ArtButton` and the other art components
   * read, so everything inside shares one visual identity.
   *
   * @property {string} [username] - What the identity is derived from. Defaults to "guest".
   * @property {import('svelte').Snippet} [children] - The app or the section it covers.
   *
   * @example svelte
   * <IdentityProvider username="marie_chen">
   *   <Avatar />
   *   <ArtInput field="email" />
   *   <ArtButton field="save">Save</ArtButton>
   * </IdentityProvider>
   */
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

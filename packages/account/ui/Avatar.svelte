<!--
  Standard Avatar (@stnd/account)

  Consumes the universal procedural SVG Avatar engine from @stnd/art.
  Complies with DRY law by delegating to the single source of truth.
-->
<script>
  import ArtAvatar from "@stnd/art/components/Avatar.svelte";

  let {
    src = null,
    name = "",
    username = "",
    email = "",
    seed = null,
    size = "var(--space-12)",
    variant = "auto",
    showInitials = false,
    border = false,
    shadow = false,
    class: className = "",
  } = $props();
</script>

<ArtAvatar
  {src}
  {name}
  {username}
  {email}
  {seed}
  {size}
  {variant}
  {showInitials}
  {border}
  {shadow}
  class={className}
/>

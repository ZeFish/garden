<script>
  /**
   * @component Avatar (account)
   * @description The avatar of `@stnd/account`. It adds nothing of its own: it hands everything
   * to the procedural avatar engine of `@stnd/art`, so there is one source of
   * truth for how a person is drawn.
   *
   * @property {string | null} [src] - An image URL. When it is missing or fails to load, the
   *   procedural avatar takes its place.
   * @property {string} [name] - The name the avatar is drawn from.
   * @property {string} [username] - Used when `name` is empty.
   * @property {string} [email] - Used when neither name nor username is given.
   * @property {string | null} [seed] - Overrides what the avatar is drawn from.
   * @property {string} [size] - Any CSS length, a token such as `var(--space-12)` included.
   * @property {string} [variant] - The procedural style. "auto" picks one from the seed.
   * @property {boolean} [showInitials] - Draw the initials over the art.
   * @property {boolean} [border] - Draw a ring around it.
   * @property {boolean} [shadow] - Cast a shadow.
   * @property {string} [class] - Extra classes.
   *
   * @example svelte
   * <Avatar name={user.name} src={user.image} size="3rem" />
   */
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

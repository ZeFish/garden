<script>
  import { timeAgo } from "@stnd/utils";
  import NoteActions from "./NoteActions.svelte";

  /**
   * @typedef {Object} NoteCardProps
   * @property {any} [note]
   * @property {boolean} [hideMeta]
   * @property {boolean} [showVisibility]
   */

  /** @type {NoteCardProps} */
  let {
    note = {},
    hideMeta = false,
    showVisibility = false,
  } = $props();

  const raw = $derived(note?.raw || note || {});
  const title = $derived(raw.title || "Untitled");
  const excerpt = $derived(raw.excerpt || "");
  const slug = $derived(raw.slug || "");

  const isDev = typeof window !== "undefined"
    ? (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
    : import.meta.env?.DEV ?? false;

  const hasVerifiedCustomDomain = $derived(
    Boolean(raw.custom_domain && raw.custom_domain_verified)
  );

  const noteUrl = $derived(
    isDev
      ? raw.url?.canonical || raw.url?.short || (slug ? `/${slug}` : "#")
      : hasVerifiedCustomDomain
        ? raw.url?.absolute || raw.url?.canonical || "#"
        : raw.url?.canonical || raw.url?.short || (slug ? `/${slug}` : "#")
  );

  const date = $derived(timeAgo(raw.created_at));

  const isAnonymous = $derived(
    raw.owner_id === "anonymous-system-user" || raw.isAnonymous
  );
  const authorName = $derived(
    isAnonymous ? "" : raw.username || (raw.owner_id ? `user-${raw.owner_id}` : "")
  );

  const authorProfileUrl = $derived.by(() => {
    if (!authorName) return "#";
    const cleanUser = authorName.replace(/^@/, "");
    if (isDev) return `/@${cleanUser}`;
    return raw.author?.url?.profile || `https://standard.garden/@${cleanUser}`;
  });

  const visibility = $derived(raw.visibility || "public");
  const isPrivate = $derived(showVisibility && visibility !== "public");
</script>

<article
  class="note-card no-decoration{isPrivate ? ` ${visibility}` : ''}"
  data-note-slug={slug}
>
  {#if showVisibility}
    <div class="note-card__actions">
      <NoteActions
        {slug}
        {visibility}
        editUrl={`/writer/${slug}`}
      />
    </div>
  {/if}
  <h3 class="note-title">
    <a href={noteUrl} data-astro-prefetch>{title}</a>
  </h3>
  {#if !hideMeta}
    <div class="note-meta">
      {#if authorName}
        <a href={authorProfileUrl} class="note-author">
          {authorName}
        </a>
        -
      {/if}
      <span class="note-date">{date}</span>
    </div>
  {/if}
  {#if excerpt}
    <p class="note-excerpt">{excerpt}</p>
  {/if}
</article>

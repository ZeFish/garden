<script>
  import Icon from "@stnd/icon/Icon.svelte";

  let {
    preferences,
    classicalThemes,
    companionThemes,
    extendedThemes,
    showAllThemes = $bindable(false),
    onUpdatePreference,
  } = $props();
</script>

<header>
  <h3>Apparence & Thème</h3>
  <p class="muted">Personnalisez l'ambiance lumineuse et la typographie de votre jardin.</p>
</header>

<h4 class="section-title">Mode d'affichage</h4>
<div class="color-mode-cards mb-1">
  <button type="button"
    class="color-mode-card"
    data-active={preferences.colorMode === "auto" ? "" : undefined}
    onclick={() => onUpdatePreference("colorMode", "auto")}
  >
    <div class="preview-box auto">
      <Icon icon="ph:desktop" />
    </div>
    <span class="card-name">Automatique</span>
    <span class="card-desc">Suit l'OS</span>
  </button>

  <button type="button"
    class="color-mode-card"
    data-active={preferences.colorMode === "light" ? "" : undefined}
    onclick={() => onUpdatePreference("colorMode", "light")}
  >
    <div class="preview-box light">
      <Icon icon="ph:sun" />
    </div>
    <span class="card-name">Clair</span>
    <span class="card-desc">Papier net</span>
  </button>

  <button type="button"
    class="color-mode-card"
    data-active={preferences.colorMode === "dark" ? "" : undefined}
    onclick={() => onUpdatePreference("colorMode", "dark")}
  >
    <div class="preview-box dark">
      <Icon icon="ph:moon" />
    </div>
    <span class="card-name">Sombre</span>
    <span class="card-desc">Nocturne</span>
  </button>
</div>

<div class="flex items-center justify-between mb-half">
  <h4 class="section-title my-0">Thème typographique actif</h4>
  {#if preferences.theme && preferences.theme !== "humanist"}
    <button
      class="ghost small"
      onclick={() => onUpdatePreference("theme", "")}
      type="button"
      title="Rétablir le thème par défaut du jardin en ligne"
    >
      <Icon icon="ph:arrow-counter-clockwise" />
      <span>Réinitialiser par défaut</span>
    </button>
  {/if}
</div>
<div class="themes-grid">
  {#each classicalThemes as t}
    <button type="button"
      class="theme-card"
      data-active={preferences.theme === t.id || (!preferences.theme && t.id === "humanist") ? "" : undefined}
      onclick={() => onUpdatePreference("theme", t.id)}
    >
      <div class="theme-header">
        <span class="theme-name">{t.name}</span>
        {#if t.tag}
          <span class="theme-badge">{t.tag}</span>
        {/if}
      </div>
      <p class="theme-desc">{t.desc}</p>
    </button>
  {/each}
  {#each companionThemes as t}
    <button type="button"
      class="theme-card"
      data-active={preferences.theme === t.id ? "" : undefined}
      onclick={() => onUpdatePreference("theme", t.id)}
    >
      <div class="theme-header">
        <span class="theme-name">{t.name}</span>
        {#if t.tag}
          <span class="theme-badge">{t.tag}</span>
        {/if}
      </div>
      <p class="theme-desc">{t.desc}</p>
    </button>
  {/each}
</div>

{#if !showAllThemes && !extendedThemes.some((t) => t.id === preferences.theme)}
  <button
    type="button"
    class="ghost small mt-1 w-full flex items-center justify-center gap-half"
    onclick={() => (showAllThemes = true)}
  >
    <Icon icon="ph:plus" />
    <span>Afficher les thèmes alternatifs ({extendedThemes.length})</span>
  </button>
{:else}
  <div class="mt-2 mb-half">
    <span class="badge text-3xs uppercase muted">Thèmes alternatifs</span>
  </div>
  <div class="themes-grid">
    {#each extendedThemes as t}
      <button type="button"
        class="theme-card"
        data-active={preferences.theme === t.id ? "" : undefined}
        onclick={() => onUpdatePreference("theme", t.id)}
      >
        <div class="theme-header">
          <span class="theme-name">{t.name}</span>
          {#if t.tag}
            <span class="theme-badge">{t.tag}</span>
          {/if}
        </div>
        <p class="theme-desc">{t.desc}</p>
      </button>
    {/each}
  </div>
{/if}

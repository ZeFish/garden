<script>
    import Icon from "@stnd/ui/Icon.svelte";
    import { onMount } from "svelte";

    let { setSize, close, back } = $props();

    // ─── Categories ─────────────────────────────────────────────
    const categories = [
        { id: "general",      label: "General",      icon: "ph:sliders-horizontal" },
        { id: "appearance",   label: "Appearance",   icon: "ph:palette" },
        { id: "typography",   label: "Typography",   icon: "ph:text-aa" },
        { id: "accessibility",label: "Accessibility",icon: "ph:eye" },
        { id: "notifications",label: "Notifications",icon: "ph:bell" },
        { id: "privacy",      label: "Privacy",      icon: "ph:shield-check" },
        { id: "language",     label: "Language",      icon: "ph:translate" },
        { id: "advanced",     label: "Advanced",     icon: "ph:code" },
    ];

    let activeCategory = $state("general");

    onMount(() => {
        setSize({ width: "wide", height: "tall" });
    });

    // ─── Mock State ─────────────────────────────────────────────
    let startupView = $state("dashboard");
    let compactMode = $state(true);
    let sidebarPosition = $state("left");
    let animations = $state(true);
    let autoSave = $state(true);
    let autoSaveInterval = $state("30");

    let themeMode = $state("system");
    let accentColor = $state("auto");
    let contentWidth = $state("default");
    let borderRadius = $state("default");

    let fontText = $state("sans");
    let fontHeader = $state("inter");
    let typeScale = $state("silver");
    let fontSize = $state("16");

    let reducedMotion = $state(false);
    let highContrast = $state(false);
    let focusIndicators = $state(true);
    let largeClickTargets = $state(false);

    let emailNotifications = $state(true);
    let pushNotifications = $state(false);
    let digestFrequency = $state("daily");

    let analytics = $state(false);
    let cookieConsent = $state("essential");

    let uiLanguage = $state("en");
    let dateFormat = $state("auto");

    let devMode = $state(false);
    let debugOverlay = $state(false);
    let cacheStrategy = $state("normal");
</script>

<div class="sv-root">
    <!-- Sidebar -->
    <nav class="sv-sidebar">
        <div class="sv-sidebar-title">Preferences</div>

        <ul class="sv-sidebar-nav">
            {#each categories as cat}
                <li>
                    <button
                        class="sv-sidebar-item"
                        class:active={activeCategory === cat.id}
                        onclick={() => (activeCategory = cat.id)}
                    >
                        <Icon icon={cat.icon} width="1em" height="1em" />
                        <span>{cat.label}</span>
                    </button>
                </li>
            {/each}
        </ul>

        <div class="sv-sidebar-footer">
            <button class="sv-sidebar-item" onclick={back}>
                <Icon icon="ph:arrow-left" width="1em" height="1em" />
                <span>Back</span>
            </button>
        </div>
    </nav>

    <!-- Content -->
    <div class="sv-content">

        {#if activeCategory === "general"}
            <header class="sv-header">
                <h2>General</h2>
                <p>Core workspace preferences.</p>
            </header>

            <div class="sv-section">
                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Startup View</div>
                        <div class="sv-desc">Choose what to see when you open the app.</div>
                    </div>
                    <select bind:value={startupView}>
                        <option value="dashboard">Dashboard</option>
                        <option value="last-opened">Last Opened</option>
                        <option value="blank">Blank Page</option>
                    </select>
                </div>

                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Compact Mode</div>
                        <div class="sv-desc">Reduce whitespace and interface density.</div>
                    </div>
                    <label class="sv-switch">
                        <input type="checkbox" bind:checked={compactMode} />
                        <span class="sv-switch-track"></span>
                    </label>
                </div>

                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Sidebar Position</div>
                        <div class="sv-desc">Which side to dock the navigation.</div>
                    </div>
                    <div class="sv-segmented">
                        <button class:active={sidebarPosition === "left"} onclick={() => (sidebarPosition = "left")}>Left</button>
                        <button class:active={sidebarPosition === "right"} onclick={() => (sidebarPosition = "right")}>Right</button>
                    </div>
                </div>

                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Animations</div>
                        <div class="sv-desc">Enable smooth transitions and motion.</div>
                    </div>
                    <label class="sv-switch">
                        <input type="checkbox" bind:checked={animations} />
                        <span class="sv-switch-track"></span>
                    </label>
                </div>

                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Auto-Save</div>
                        <div class="sv-desc">Automatically save changes as you work.</div>
                    </div>
                    <label class="sv-switch">
                        <input type="checkbox" bind:checked={autoSave} />
                        <span class="sv-switch-track"></span>
                    </label>
                </div>

                {#if autoSave}
                    <div class="sv-row sv-row-indent">
                        <div class="sv-row-text">
                            <div class="sv-label">Save Interval</div>
                        </div>
                        <select bind:value={autoSaveInterval}>
                            <option value="10">Every 10s</option>
                            <option value="30">Every 30s</option>
                            <option value="60">Every 60s</option>
                        </select>
                    </div>
                {/if}
            </div>

        {:else if activeCategory === "appearance"}
            <header class="sv-header">
                <h2>Appearance</h2>
                <p>Customize the look and feel of your workspace.</p>
            </header>

            <div class="sv-section">
                <div class="sv-row-label">Theme</div>
                <div class="sv-theme-grid">
                    {#each [
                        { id: "system", label: "System",  icon: "ph:monitor" },
                        { id: "light",  label: "Light",   icon: "ph:sun" },
                        { id: "dark",   label: "Dark",    icon: "ph:moon" },
                    ] as t}
                        <button
                            class="sv-theme-card"
                            class:active={themeMode === t.id}
                            onclick={() => (themeMode = t.id)}
                        >
                            <Icon icon={t.icon} width="1.5em" height="1.5em" />
                            <span>{t.label}</span>
                        </button>
                    {/each}
                </div>
            </div>

            <div class="sv-section">
                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Accent Color</div>
                        <div class="sv-desc">Highlight color for buttons and links.</div>
                    </div>
                    <div class="sv-color-swatches">
                        {#each [
                            { id: "auto",    color: "var(--color-accent)" },
                            { id: "blue",    color: "var(--color-blue)" },
                            { id: "green",   color: "var(--color-green)" },
                            { id: "orange",  color: "var(--color-orange)" },
                            { id: "red",     color: "var(--color-red)" },
                            { id: "magenta", color: "var(--color-magenta)" },
                            { id: "cyan",    color: "var(--color-cyan)" },
                        ] as c}
                            <button
                                class="sv-swatch"
                                class:active={accentColor === c.id}
                                style="--swatch-color: {c.color};"
                                onclick={() => (accentColor = c.id)}
                                aria-label={c.id}
                            ></button>
                        {/each}
                    </div>
                </div>

                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Content Width</div>
                        <div class="sv-desc">Maximum width for readable content.</div>
                    </div>
                    <select bind:value={contentWidth}>
                        <option value="narrow">Narrow (32rem)</option>
                        <option value="default">Default (42rem)</option>
                        <option value="wide">Wide (50rem)</option>
                        <option value="full">Full width</option>
                    </select>
                </div>

                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Border Radius</div>
                        <div class="sv-desc">Corner rounding for cards and buttons.</div>
                    </div>
                    <div class="sv-segmented">
                        <button class:active={borderRadius === "sharp"} onclick={() => (borderRadius = "sharp")}>Sharp</button>
                        <button class:active={borderRadius === "default"} onclick={() => (borderRadius = "default")}>Default</button>
                        <button class:active={borderRadius === "round"} onclick={() => (borderRadius = "round")}>Round</button>
                    </div>
                </div>
            </div>

        {:else if activeCategory === "typography"}
            <header class="sv-header">
                <h2>Typography</h2>
                <p>Control fonts, sizes, and the typographic scale.</p>
            </header>

            <div class="sv-section">
                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Text Font</div>
                        <div class="sv-desc">Primary font for body text.</div>
                    </div>
                    <select bind:value={fontText}>
                        <option value="sans">Sans-serif (Instrument Sans)</option>
                        <option value="serif">Serif (Newsreader)</option>
                        <option value="mono">Monospace (IBM Plex Mono)</option>
                    </select>
                </div>

                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Header Font</div>
                        <div class="sv-desc">Font for headings and display text.</div>
                    </div>
                    <select bind:value={fontHeader}>
                        <option value="inter">Inter</option>
                        <option value="sans">Sans-serif</option>
                        <option value="serif">Serif</option>
                    </select>
                </div>

                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Type Scale Ratio</div>
                        <div class="sv-desc">Mathematical ratio for the modular scale.</div>
                    </div>
                    <select bind:value={typeScale}>
                        <option value="golden">Golden (1.618)</option>
                        <option value="silver">Silver (1.414)</option>
                        <option value="halfstep">Half-step (1.272)</option>
                        <option value="quarterstep">Quarter-step (1.128)</option>
                    </select>
                </div>

                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Base Font Size</div>
                        <div class="sv-desc">Root size for all typography (px).</div>
                    </div>
                    <div class="sv-inline-input">
                        <input type="number" min="12" max="24" step="1" bind:value={fontSize} />
                        <span class="sv-unit">px</span>
                    </div>
                </div>
            </div>

            <div class="sv-section">
                <div class="sv-row-label">Preview</div>
                <div class="sv-type-preview">
                    <div style="font-size:2em;font-weight:700;line-height:1.1;">The quick brown fox</div>
                    <div style="font-size:1.4em;font-weight:600;line-height:1.2;">jumps over the lazy dog</div>
                    <div style="font-size:1em;line-height:1.5;">
                        Typography is the art and technique of arranging type to make written language legible, readable, and appealing when displayed.
                    </div>
                    <div style="font-size:0.85em;opacity:0.6;">
                        ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789
                    </div>
                </div>
            </div>

        {:else if activeCategory === "accessibility"}
            <header class="sv-header">
                <h2>Accessibility</h2>
                <p>Make the interface more comfortable for everyone.</p>
            </header>

            <div class="sv-section">
                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Reduce Motion</div>
                        <div class="sv-desc">Minimize animations and transitions.</div>
                    </div>
                    <label class="sv-switch">
                        <input type="checkbox" bind:checked={reducedMotion} />
                        <span class="sv-switch-track"></span>
                    </label>
                </div>

                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">High Contrast</div>
                        <div class="sv-desc">Increase contrast for text and borders.</div>
                    </div>
                    <label class="sv-switch">
                        <input type="checkbox" bind:checked={highContrast} />
                        <span class="sv-switch-track"></span>
                    </label>
                </div>

                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Focus Indicators</div>
                        <div class="sv-desc">Show visible outlines on focused elements.</div>
                    </div>
                    <label class="sv-switch">
                        <input type="checkbox" bind:checked={focusIndicators} />
                        <span class="sv-switch-track"></span>
                    </label>
                </div>

                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Large Click Targets</div>
                        <div class="sv-desc">Increase minimum size for interactive elements.</div>
                    </div>
                    <label class="sv-switch">
                        <input type="checkbox" bind:checked={largeClickTargets} />
                        <span class="sv-switch-track"></span>
                    </label>
                </div>
            </div>

        {:else if activeCategory === "notifications"}
            <header class="sv-header">
                <h2>Notifications</h2>
                <p>Control how and when you receive updates.</p>
            </header>

            <div class="sv-section">
                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Email Notifications</div>
                        <div class="sv-desc">Receive updates via email.</div>
                    </div>
                    <label class="sv-switch">
                        <input type="checkbox" bind:checked={emailNotifications} />
                        <span class="sv-switch-track"></span>
                    </label>
                </div>

                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Push Notifications</div>
                        <div class="sv-desc">Show browser push notifications.</div>
                    </div>
                    <label class="sv-switch">
                        <input type="checkbox" bind:checked={pushNotifications} />
                        <span class="sv-switch-track"></span>
                    </label>
                </div>

                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Digest Frequency</div>
                        <div class="sv-desc">How often to bundle notifications.</div>
                    </div>
                    <select bind:value={digestFrequency}>
                        <option value="realtime">Real-time</option>
                        <option value="daily">Daily digest</option>
                        <option value="weekly">Weekly digest</option>
                        <option value="off">Off</option>
                    </select>
                </div>
            </div>

        {:else if activeCategory === "privacy"}
            <header class="sv-header">
                <h2>Privacy</h2>
                <p>Control your data and tracking preferences.</p>
            </header>

            <div class="sv-section">
                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Analytics</div>
                        <div class="sv-desc">Help improve the product with anonymous usage data.</div>
                    </div>
                    <label class="sv-switch">
                        <input type="checkbox" bind:checked={analytics} />
                        <span class="sv-switch-track"></span>
                    </label>
                </div>

                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Cookie Consent</div>
                        <div class="sv-desc">Which cookies to allow on this site.</div>
                    </div>
                    <select bind:value={cookieConsent}>
                        <option value="essential">Essential only</option>
                        <option value="functional">Essential + Functional</option>
                        <option value="all">All cookies</option>
                    </select>
                </div>
            </div>

            <div class="sv-section">
                <div class="sv-row-label">Data</div>
                <div class="sv-button-row">
                    <button class="sv-btn sv-btn-outline">Export My Data</button>
                    <button class="sv-btn sv-btn-danger">Delete Account</button>
                </div>
            </div>

        {:else if activeCategory === "language"}
            <header class="sv-header">
                <h2>Language &amp; Region</h2>
                <p>Set your preferred language and formatting.</p>
            </header>

            <div class="sv-section">
                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Interface Language</div>
                        <div class="sv-desc">Language for menus and UI text.</div>
                    </div>
                    <select bind:value={uiLanguage}>
                        <option value="en">English</option>
                        <option value="fr">Fran&ccedil;ais</option>
                        <option value="de">Deutsch</option>
                        <option value="es">Espa&ntilde;ol</option>
                        <option value="ja">Japanese</option>
                    </select>
                </div>

                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Date Format</div>
                        <div class="sv-desc">How dates are displayed across the site.</div>
                    </div>
                    <select bind:value={dateFormat}>
                        <option value="auto">Auto (browser locale)</option>
                        <option value="us">MM/DD/YYYY</option>
                        <option value="eu">DD/MM/YYYY</option>
                        <option value="iso">YYYY-MM-DD</option>
                    </select>
                </div>
            </div>

        {:else if activeCategory === "advanced"}
            <header class="sv-header">
                <h2>Advanced</h2>
                <p>Developer tools and experimental features.</p>
            </header>

            <div class="sv-section">
                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Developer Mode</div>
                        <div class="sv-desc">Show technical info and debug tools.</div>
                    </div>
                    <label class="sv-switch">
                        <input type="checkbox" bind:checked={devMode} />
                        <span class="sv-switch-track"></span>
                    </label>
                </div>

                {#if devMode}
                    <div class="sv-row sv-row-indent">
                        <div class="sv-row-text">
                            <div class="sv-label">Debug Overlay</div>
                            <div class="sv-desc">Show baseline grid and spacing overlay.</div>
                        </div>
                        <label class="sv-switch">
                            <input type="checkbox" bind:checked={debugOverlay} />
                            <span class="sv-switch-track"></span>
                        </label>
                    </div>
                {/if}

                <div class="sv-row">
                    <div class="sv-row-text">
                        <div class="sv-label">Cache Strategy</div>
                        <div class="sv-desc">How aggressively to cache assets.</div>
                    </div>
                    <select bind:value={cacheStrategy}>
                        <option value="normal">Normal</option>
                        <option value="aggressive">Aggressive</option>
                        <option value="off">Disabled</option>
                    </select>
                </div>
            </div>

            <div class="sv-section">
                <div class="sv-row-label">Danger Zone</div>
                <div class="sv-button-row">
                    <button class="sv-btn sv-btn-outline">Clear Cache</button>
                    <button class="sv-btn sv-btn-outline">Reset All Settings</button>
                </div>
            </div>
        {/if}
    </div>
</div>

<style>
    /* ─── Root Layout ───────────────────────────────────────── */
    .sv-root {
        display: flex;
        min-height: 100%;
        background: var(--color-background);
        font-family: var(--font-interface, var(--font-sans, system-ui));
        font-size: var(--size-sm, 0.875rem);
        color: var(--color-foreground);
    }

    /* ─── Sidebar ───────────────────────────────────────────── */
    .sv-sidebar {
        display: flex;
        flex-direction: column;
        width: 190px;
        flex-shrink: 0;
        padding: var(--space, 1rem) var(--space-d2, 0.5rem);
        border-right: var(--border, 1px solid #eee);
        background: color-mix(in oklch, var(--color-foreground) 3%, var(--color-background));
    }

    .sv-sidebar-title {
        font-size: var(--size-xs, 0.75rem);
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--color-subtle, #999);
        padding: 0 var(--space-d4, 0.25rem);
        margin-bottom: var(--space-d2, 0.5rem);
    }

    .sv-sidebar-nav {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 1px;
    }

    .sv-sidebar-item {
        display: flex;
        align-items: center;
        gap: var(--space-d4, 0.5rem);
        width: 100%;
        padding: var(--space-d4, 0.35rem) var(--space-d4, 0.5rem);
        border: none;
        border-radius: var(--radius, 6px);
        background: transparent;
        color: var(--color-muted, #666);
        font-size: var(--size-sm, 0.85rem);
        font-family: inherit;
        cursor: pointer;
        transition: all 0.15s ease;
        text-align: left;
        box-shadow: none;
    }

    .sv-sidebar-item:hover {
        background: var(--color-background-hover, rgba(0,0,0,0.04));
        color: var(--color-foreground);
    }

    .sv-sidebar-item.active {
        background: var(--color-accent);
        color: var(--color-on-accent, #fff);
    }

    .sv-sidebar-footer {
        margin-top: auto;
        padding-top: var(--space-d2, 0.5rem);
        border-top: var(--border, 1px solid #eee);
    }

    /* ─── Content ───────────────────────────────────────────── */
    .sv-content {
        flex: 1;
        min-width: 0;
        padding: var(--space, 1.25rem) var(--space-2, 1.5rem);
        overflow-y: auto;
    }

    .sv-header {
        margin-bottom: var(--space, 1.25rem);
        padding-bottom: var(--space-d2, 0.75rem);
        border-bottom: var(--border, 1px solid #eee);
    }

    .sv-header h2 {
        font-size: var(--size-lg, 1.25rem);
        font-weight: 700;
        margin: 0;
    }

    .sv-header p {
        margin: var(--space-d8, 0.25rem) 0 0;
        color: var(--color-muted, #666);
        font-size: var(--size-sm, 0.85rem);
    }

    /* ─── Sections ──────────────────────────────────────────── */
    .sv-section {
        margin-bottom: var(--space, 1.25rem);
    }

    .sv-section + .sv-section {
        padding-top: var(--space, 1.25rem);
        border-top: var(--border, 1px solid #eee);
    }

    .sv-row-label {
        font-size: var(--size-xs, 0.75rem);
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--color-subtle, #999);
        margin-bottom: var(--space-d4, 0.5rem);
    }

    /* ─── Setting Row ───────────────────────────────────────── */
    .sv-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--space, 1rem);
        padding: var(--space-d4, 0.5rem) 0;
    }

    .sv-row + .sv-row {
        border-top: 1px solid color-mix(in oklch, var(--color-border) 50%, transparent);
    }

    .sv-row-indent {
        padding-left: var(--space, 1rem);
    }

    .sv-row-text {
        flex: 1;
        min-width: 0;
    }

    .sv-label {
        font-weight: 500;
        color: var(--color-foreground);
    }

    .sv-desc {
        font-size: var(--size-xs, 0.8rem);
        color: var(--color-muted, #888);
        margin-top: 1px;
    }

    /* ─── Form Controls ─────────────────────────────────────── */
    select {
        padding: var(--space-d8, 0.25rem) var(--space-d4, 0.5rem);
        border-radius: var(--radius, 6px);
        border: var(--border, 1px solid #ddd);
        background: var(--color-background);
        color: var(--color-foreground);
        font-size: var(--size-xs, 0.8rem);
        font-family: inherit;
        min-width: 140px;
    }

    /* ─── Switch Toggle ─────────────────────────────────────── */
    .sv-switch {
        position: relative;
        display: inline-flex;
        width: 36px;
        height: 20px;
        flex-shrink: 0;
    }

    .sv-switch input {
        position: absolute;
        opacity: 0;
        width: 0;
        height: 0;
    }

    .sv-switch-track {
        position: absolute;
        inset: 0;
        background: var(--color-border, #ccc);
        border-radius: 20px;
        cursor: pointer;
        transition: background 0.2s;
    }

    .sv-switch-track::before {
        content: "";
        position: absolute;
        width: 14px;
        height: 14px;
        left: 3px;
        top: 3px;
        background: #fff;
        border-radius: 50%;
        transition: transform 0.2s;
        box-shadow: 0 1px 2px rgba(0,0,0,0.2);
    }

    .sv-switch input:checked + .sv-switch-track {
        background: var(--color-accent, #007bff);
    }

    .sv-switch input:checked + .sv-switch-track::before {
        transform: translateX(16px);
    }

    /* ─── Segmented Control ─────────────────────────────────── */
    .sv-segmented {
        display: inline-flex;
        border-radius: var(--radius, 6px);
        border: var(--border, 1px solid #ddd);
        overflow: hidden;
    }

    .sv-segmented button {
        padding: var(--space-d8, 0.25rem) var(--space-d2, 0.75rem);
        border: none;
        background: transparent;
        color: var(--color-muted, #888);
        font-size: var(--size-xs, 0.8rem);
        font-family: inherit;
        cursor: pointer;
        transition: all 0.15s;
        box-shadow: none;
        border-radius: 0;
    }

    .sv-segmented button + button {
        border-left: var(--border, 1px solid #ddd);
    }

    .sv-segmented button.active {
        background: var(--color-accent);
        color: var(--color-on-accent, #fff);
    }

    /* ─── Theme Cards ───────────────────────────────────────── */
    .sv-theme-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: var(--space-d4, 0.5rem);
        margin-bottom: var(--space-d2, 0.75rem);
    }

    .sv-theme-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: var(--space-d4, 0.3rem);
        padding: var(--space-d2, 0.75rem) var(--space-d4, 0.5rem);
        border: 2px solid var(--color-border, #ddd);
        border-radius: var(--radius, 8px);
        background: var(--color-background);
        color: var(--color-muted, #888);
        font-size: var(--size-xs, 0.8rem);
        font-family: inherit;
        cursor: pointer;
        transition: all 0.15s;
        box-shadow: none;
    }

    .sv-theme-card.active {
        border-color: var(--color-accent);
        color: var(--color-accent);
    }

    /* ─── Color Swatches ────────────────────────────────────── */
    .sv-color-swatches {
        display: flex;
        gap: 6px;
    }

    .sv-swatch {
        width: 22px;
        height: 22px;
        border-radius: 50%;
        border: 2px solid transparent;
        background: var(--swatch-color);
        cursor: pointer;
        padding: 0;
        transition: all 0.15s;
        box-shadow: none;
    }

    .sv-swatch.active {
        border-color: var(--color-foreground);
        box-shadow: 0 0 0 2px var(--color-background), 0 0 0 4px var(--swatch-color);
    }

    /* ─── Inline Input ──────────────────────────────────────── */
    .sv-inline-input {
        display: inline-flex;
        align-items: center;
        border: var(--border, 1px solid #ddd);
        border-radius: var(--radius, 6px);
        overflow: hidden;
    }

    .sv-inline-input input {
        width: 56px;
        padding: var(--space-d8, 0.25rem) var(--space-d4, 0.5rem);
        border: none;
        background: transparent;
        color: var(--color-foreground);
        font-size: var(--size-xs, 0.8rem);
        font-family: inherit;
        text-align: right;
        outline: none;
        box-shadow: none;
    }

    .sv-unit {
        padding: var(--space-d8, 0.25rem) var(--space-d4, 0.5rem);
        background: color-mix(in oklch, var(--color-foreground) 5%, var(--color-background));
        color: var(--color-muted, #888);
        font-size: var(--size-xs, 0.75rem);
        border-left: var(--border, 1px solid #ddd);
    }

    /* ─── Typography Preview ────────────────────────────────── */
    .sv-type-preview {
        display: flex;
        flex-direction: column;
        gap: var(--space-d4, 0.5rem);
        padding: var(--space, 1rem);
        border-radius: var(--radius, 8px);
        border: var(--border, 1px solid #ddd);
        background: var(--color-background);
    }

    /* ─── Buttons ───────────────────────────────────────────── */
    .sv-button-row {
        display: flex;
        gap: var(--space-d4, 0.5rem);
    }

    .sv-btn {
        padding: var(--space-d4, 0.4rem) var(--space-d2, 0.75rem);
        border-radius: var(--radius, 6px);
        font-size: var(--size-xs, 0.8rem);
        font-family: inherit;
        cursor: pointer;
        transition: all 0.15s;
        border: none;
        box-shadow: none;
    }

    .sv-btn-outline {
        background: transparent;
        border: var(--border, 1px solid #ddd);
        color: var(--color-foreground);
    }

    .sv-btn-outline:hover {
        background: var(--color-background-hover, rgba(0,0,0,0.04));
    }

    .sv-btn-danger {
        background: var(--color-red, #e53e3e);
        color: #fff;
        border: none;
    }

    .sv-btn-danger:hover {
        opacity: 0.9;
    }
</style>

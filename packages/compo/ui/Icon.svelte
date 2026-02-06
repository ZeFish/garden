<script>
    import Iconify from "@iconify/svelte";
    let { icon = "", width = "1.2em", height = "1.2em", ...props } = $props();

    /**
     * Universal Icon Mapper
     * Maps legacy tokens to standard Iconify names (mostly Phosphor ph:).
     */
    function normalizeIcon(i) {
        if (!i) return "";
        if (i.includes(":")) return i; // Pass through (ph:..., lucide:..., bx:...)

        // Token mapping (from icons.js and launcher defaults)
        const tokens = {
            // Essentials
            search: "ph:magnifying-glass",
            close: "ph:x",
            menu: "ph:list",
            back: "ph:arrow-left",
            home: "ph:house",
            settings: "ph:sliders",

            // Actions
            save: "ph:floppy-disk",
            edit: "ph:pencil-simple",
            trash: "ph:trash",
            share: "ph:share-network",
            copy: "ph:copy",
            plus: "ph:plus",
            command: "ph:terminal-window",
            login: "ph:sign-in",
            logout: "ph:sign-out",
            plant: "ph:plant",

            // Status
            warning: "ph:warning",
            error: "ph:warning-circle",
            success: "ph:check-circle",
            loading: "ph:spinner",

            // Types
            note: "ph:file-text",
            image: "ph:image",
            folder: "ph:folder",
            key: "ph:key",
            link: "ph:link",
            calendar: "ph:calendar",
            user: "ph:user",
        };

        return tokens[i] || i;
    }

    let iconName = $derived(normalizeIcon(icon));
</script>

{#if iconName}
    <Iconify icon={iconName} {width} {height} {...props} />
{/if}

/**
 * Icon Token Map
 * Short names → Iconify identifiers (prefix:name).
 *
 * This is the single source of truth for icon aliases.
 * Both Icon.svelte and Icon.astro consume this map through normalize().
 *
 * Any Iconify prefix works: ph, lucide, mdi, tabler, heroicons, etc.
 * Browse available icons at https://icon-sets.iconify.design
 */

export const tokens = {
	// ── Essentials ──────────────────────────────────────────────
	search: "ph:magnifying-glass",
	close: "ph:x",
	menu: "ph:list",
	back: "ph:arrow-left",
	forward: "ph:arrow-right",
	home: "ph:house",
	settings: "ph:sliders",

	// ── Actions ─────────────────────────────────────────────────
	save: "ph:floppy-disk",
	edit: "ph:pencil-simple",
	trash: "ph:trash",
	share: "ph:share-network",
	copy: "ph:copy",
	plus: "ph:plus",
	minus: "ph:minus",
	check: "ph:check",
	command: "ph:terminal-window",
	login: "ph:sign-in",
	logout: "ph:sign-out",
	plant: "ph:plant",
	download: "ph:download-simple",
	upload: "ph:upload-simple",
	refresh: "ph:arrows-clockwise",

	// ── Status ──────────────────────────────────────────────────
	warning: "ph:warning",
	error: "ph:warning-circle",
	success: "ph:check-circle",
	info: "ph:info",
	loading: "ph:spinner",

	// ── Types ───────────────────────────────────────────────────
	note: "ph:file-text",
	image: "ph:image",
	folder: "ph:folder",
	key: "ph:key",
	link: "ph:link",
	calendar: "ph:calendar",
	user: "ph:user",
	lock: "ph:lock",
	globe: "ph:globe",
	mail: "ph:envelope",
	star: "ph:star",
	heart: "ph:heart",
	eye: "ph:eye",
	code: "ph:code",
};

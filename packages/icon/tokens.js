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
  bookmark: "ph:bookmark",
  admin: "ph:shield-chevron",
  cart: "ph:shopping-cart-simple",
  palette: "ph:palette",
  access: "ph:key",

  users: "ph:users",
  workshop: "lucide:anvil",
  robot: "ph:robot",

  // ── Garden & Launcher ───────────────────────────────────────
  obsidian: "ph:obsidian",
  "obsidian-color": "ph:obsidian-color",
  mycelium: "ph:graph",
  daily: "ph:calendar",
  random: "ph:shuffle",
  standard: "ph:scroll",
  documentations: "ph:books",
  highlight: "ph:highlighter",

  // ── Items ─────────────────────────────────────────────────
  book: "ph:book",
  "book-open": "ph:book-open",

  "caret-down": "ph:caret-down",
  "caret-left": "ph:caret-left",
  "caret-right": "ph:caret-right",

  "arrow-left": "ph:arrow-left",
  "arrow-right": "ph:arrow-right",
  check: "ph:check",

  // ── Actions ─────────────────────────────────────────────────
  save: "ph:floppy-disk",
  send: "ph:paper-plane-tilt",
  edit: "ph:pencil-simple",
  trash: "ph:trash",
  share: "ph:share-network",
  copy: "ph:copy",
  plus: "ph:plus",
  minus: "ph:minus",
  command: "ph:terminal-window",
  login: "ph:sign-in",
  logout: "ph:sign-out",
  plant: "ph:plant",
  download: "ph:download-simple",
  upload: "ph:upload-simple",
  refresh: "ph:arrows-clockwise",
  mouse: "ph:mouse",
  import: "ph:download-simple",
  export: "ph:upload-simple",
  "dots-three": "ph:dots-three",
  "mouse-left-click": "ph:mouse-left-click",
  "mouse-center-click": "ph:mouse-center-click",
  "mouse-right-click": "ph:mouse-right-click",

  // ── Status ──────────────────────────────────────────────────
  warning: "ph:warning",
  error: "ph:warning-circle",
  success: "ph:check-circle",
  info: "ph:info",
  loading: "ph:spinner",

  // ── Types ───────────────────────────────────────────────────
  note: "ph:file-text",
  draft: "ph:file-dashed",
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

  // ── Editor ──────────────────────────────────────────────────
  bold: "ph:text-b",
  italic: "ph:text-italic",
  underline: "ph:text-underline",
  strikethrough: "ph:text-strikethrough",
  "heading-1": "ph:text-h-one",
  "heading-2": "ph:text-h-two",
  "heading-3": "ph:text-h-three",
  quote: "ph:quotes",
  "list-ul": "ph:list-bullets",
  "list-ol": "ph:list-numbers",
  "list-check": "ph:list-checks",
  "link-add": "ph:link-simple",
  "link-remove": "ph:link-simple-break",
  indent: "ph:text-indent",
  outdent: "ph:text-outdent",
  align_left: "ph:text-align-left",
  align_center: "ph:text-align-center",
  align_right: "ph:text-align-right",
  align_justify: "ph:text-align-justify",
  "image-add": "ph:image-square-plus",
  table: "ph:table",
  divider: "ph:minus",
  undo: "ph:arrow-counter-clockwise",
  redo: "ph:arrow-clockwise",
  "format-clear": "ph:text-t-slash",
};

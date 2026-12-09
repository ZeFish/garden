import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = import.meta.url ? path.dirname(fileURLToPath(import.meta.url)) : "";
const STYLES_DIR = __dirname ? path.resolve(__dirname, "../../../styles") : "";

export const UTILITIES = [
  {
    category: "layout_display",
    title: "Display & Visibility",
    classes: [
      { name: ".flex", description: "Display flex container", example: '<div class="flex gap-2">...</div>' },
      { name: ".inline-flex", description: "Display inline flex container", example: '<span class="inline-flex items-center">...</span>' },
      { name: ".grid", description: "Display grid container", example: '<div class="grid grid-3 gap-2">...</div>' },
      { name: ".inline-grid", description: "Display inline grid", example: '<span class="inline-grid">...</span>' },
      { name: ".block", description: "Display block", example: '<div class="block">...</div>' },
      { name: ".inline-block", description: "Display inline-block", example: '<span class="inline-block">...</span>' },
      { name: ".hidden", description: "Hide element (display: none)", example: '<div class="hidden">...</div>' }
    ]
  },
  {
    category: "layout_flexbox",
    title: "Flexbox Alignment & Helpers",
    classes: [
      { name: ".flex-col", description: "Flex direction column", example: '<div class="flex flex-col gap-2">...</div>' },
      { name: ".flex-wrap", description: "Allow flex items to wrap", example: '<div class="flex flex-wrap gap-2">...</div>' },
      { name: ".items-center", description: "Align items center along cross axis", example: '<div class="flex items-center">...</div>' },
      { name: ".items-start", description: "Align items start", example: '<div class="flex items-start">...</div>' },
      { name: ".items-end", description: "Align items end", example: '<div class="flex items-end">...</div>' },
      { name: ".justify-between", description: "Justify content space-between", example: '<div class="flex justify-between">...</div>' },
      { name: ".justify-center", description: "Justify content center", example: '<div class="flex justify-center">...</div>' },
      { name: ".justify-end", description: "Justify content end", example: '<div class="flex justify-end">...</div>' },
      { name: ".flex-right", description: "Standard helper pushing content to the right (margin-left: auto)", example: '<div class="flex"><div class="flex-right"><button>Save</button></div></div>' },
      { name: ".flex-left", description: "Standard helper pushing content to the left", example: '<div class="flex"><div class="flex-left">...</div></div>' },
      { name: ".flex-1", description: "Flex grow, shrink, and basis 0%", example: '<div class="flex-1">...</div>' }
    ]
  },
  {
    category: "layout_grid",
    title: "Swiss Grid (1 to 12 Columns)",
    description: "Multi-column grid based on the Swiss 12-column layout.",
    classes: [
      { name: ".grid-1", description: "1 column grid", example: '<div class="grid grid-1 gap-2">...</div>' },
      { name: ".grid-2", description: "2 column grid", example: '<div class="grid grid-2 gap-2">...</div>' },
      { name: ".grid-3", description: "3 column grid", example: '<div class="grid grid-3 gap-2">...</div>' },
      { name: ".grid-4", description: "4 column grid", example: '<div class="grid grid-4 gap-2">...</div>' },
      { name: ".grid-6", description: "6 column grid", example: '<div class="grid grid-6 gap-2">...</div>' },
      { name: ".grid-12", description: "12 column grid", example: '<div class="grid grid-12 gap-2">...</div>' },
      { name: ".col-span-1 ... .col-span-12", description: "Span across n columns", example: '<div class="col-span-4">...</div>' }
    ]
  },
  {
    category: "spacing",
    title: "Spacing (Padding, Margin, Gap)",
    description: "Hybrid scale supporting mathematical rhythm (1-12, half, trim) and industrial steps (3xs..6xl).",
    classes: [
      { name: ".p-[1-12], .p-half, .p-trim", description: "Padding on all sides (multiples of baseline)", example: '<div class="p-2">Padding 2 baselines</div>' },
      { name: ".px-[1-12], .py-[1-12]", description: "Horizontal (px) and vertical (py) padding", example: '<div class="px-4 py-2">...</div>' },
      { name: ".pt-*, .pb-*, .pl-*, .pr-*", description: "Top, bottom, left, right directional padding", example: '<div class="pt-2 pb-4">...</div>' },
      { name: ".m-[1-12], .m-half, .m-auto", description: "Margin on all sides or auto", example: '<div class="m-auto">Centered</div>' },
      { name: ".mx-[1-12], .my-[1-12]", description: "Horizontal and vertical margins", example: '<div class="my-4">...</div>' },
      { name: ".mt-*, .mb-*, .ml-*, .mr-*", description: "Directional margins", example: '<div class="mt-2 mb-4">...</div>' },
      { name: ".gap-[1-12], .gap-half", description: "Flex and grid gap", example: '<div class="flex gap-2">...</div>' },
      { name: ".gap-x-*, .gap-y-*", description: "Horizontal and vertical gap", example: '<div class="grid grid-2 gap-x-4 gap-y-2">...</div>' }
    ]
  },
  {
    category: "typography",
    title: "Typography & Text Utilities",
    classes: [
      { name: ".text-xs, .text-sm, .text-base, .text-lg, .text-xl..6xl", description: "Typographic scale utilities", example: '<p class="text-lg">Large text</p>' },
      { name: ".text-muted", description: "Muted secondary text color", example: '<span class="text-muted">Secondary note</span>' },
      { name: ".text-subtle", description: "Subtle tertiary text color", example: '<span class="text-subtle">Footnote</span>' },
      { name: ".text-accent", description: "Brand accent text color", example: '<span class="text-accent">Highlighted</span>' },
      { name: ".text-center, .text-right, .text-left", description: "Text alignment", example: '<p class="text-center">Centered</p>' },
      { name: ".prose", description: "Applies the Swiss reading measure and vertical typography rhythm", example: '<article class="prose">...</article>' }
    ]
  },
  {
    category: "surfaces_borders",
    title: "Surfaces, Backgrounds, Borders & Radius",
    classes: [
      { name: ".bg-background", description: "Page background canvas", example: '<div class="bg-background">...</div>' },
      { name: ".bg-surface", description: "Panel and card surface background", example: '<div class="bg-surface p-4 border rounded">...</div>' },
      { name: ".bg-surface-raised", description: "Raised surface for modals and popovers", example: '<div class="bg-surface-raised shadow-lg">...</div>' },
      { name: ".border", description: "Default hairline border stroke", example: '<div class="border">...</div>' },
      { name: ".border-accent", description: "Border stroke using accent color", example: '<div class="border border-accent">...</div>' },
      { name: ".border-transparent", description: "Transparent border for layout preservation", example: '<div class="border-transparent">...</div>' },
      { name: ".border-b, .border-t", description: "Bottom or top hairline divider", example: '<div class="border-b">...</div>' },
      { name: ".rounded", description: "Default border radius (--radius)", example: '<div class="rounded border">...</div>' },
      { name: ".rounded-sm", description: "Small border radius (--radius-sm)", example: '<div class="rounded-sm border">...</div>' },
      { name: ".rounded-lg", description: "Large border radius (--radius-lg)", example: '<div class="rounded-lg border">...</div>' },
      { name: ".rounded-full", description: "Pill or circular border radius", example: '<div class="rounded-full">...</div>' },
      { name: ".shadow, .shadow-sm, .shadow-md, .shadow-lg, .shadow-xl", description: "Elevation shadow steps", example: '<div class="shadow-md">...</div>' }
    ]
  },
  {
    category: "components",
    title: "Component Semantics & HTML Vocabulary",
    description: "Strict semantic vocabulary required by the Standard Design System.",
    classes: [
      {
        name: "button (Zero-class)",
        description: "Zero-class interactive button. It is the primary action by default: NO CLASS IS NEEDED, and NEVER use `.primary`.",
        example: "<button>Save Changes</button>"
      },
      {
        name: "button.accent",
        description: "Action tinted with the brand accent color. Formerly `.secondary`.",
        example: '<button class="accent">Accent Action</button>'
      },
      {
        name: "button.outline",
        description: "Outlined button with hairline border and surface background.",
        example: '<button class="outline">Cancel</button>'
      },
      {
        name: "button.ghost",
        description: "Ghost button, transparent until hovered.",
        example: '<button class="ghost">Dismiss</button>'
      },
      {
        name: "button.destructive",
        description: "Destructive action button styled with error red.",
        example: '<button class="destructive">Delete Account</button>'
      },
      {
        name: "button.icon",
        description: "Square single-icon button. Sized to match baseline rhythm. Always provide aria-label.",
        example: '<button class="icon" aria-label="Close"><svg>...</svg></button>'
      },
      {
        name: "a.btn",
        description: "Anchor tag styled identically to a button. Supports variants: `.accent`, `.outline`, `.ghost`, `.destructive`.",
        example: '<a class="btn accent" href="/login">Sign In</a>'
      },
      {
        name: ".btn-group",
        description: "Segmented inline button group with shared borders. Active item uses aria-pressed='true'.",
        example: '<div class="btn-group" role="group" aria-label="View"><button aria-pressed="true">Day</button><button aria-pressed="false">Week</button></div>'
      },
      {
        name: "article.card",
        description: "Card container. Must follow structure: optional <header> (title; icon outside heading sized 1cap x 1cap), <div> (body, text goes here), optional <footer> (.flex-right for buttons). Buttons never float loose in the body.",
        example: '<article class="card">\n  <header><h3>Card Title</h3></header>\n  <div><p>Explanatory body text.</p></div>\n  <footer class="flex"><div class="flex-right"><button>Confirm</button></div></footer>\n</article>'
      },
      {
        name: ".badge",
        description: "Compact pill label. Variants: `.accent`, `.outline`, `.destructive`, `.ghost`.",
        example: '<span class="badge accent">Pro</span>'
      },
      {
        name: ".tag",
        description: "Muted label that turns accent on hover. Ideal for topic tags.",
        example: '<a class="tag" href="/tag/design">#design</a>'
      },
      {
        name: ".loader",
        description: "Rotating circular loading spinner with accent glow.",
        example: '<span class="loader" role="status" aria-label="Loading"></span>'
      }
    ]
  }
];

export function getUtilitiesByCategory(category) {
  if (!category) return UTILITIES;
  return UTILITIES.filter(u => u.category === category || u.category.includes(category));
}

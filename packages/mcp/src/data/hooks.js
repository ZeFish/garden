/**
 * Standard Framework - Unified Hooks Specification and Registry.
 * Handled by @stnd/core loader and virtual modules.
 */

export const HOOKS_SPEC = {
  overview: "The Unified Hooks System in @stnd/core allows vertical-slice modules to extend application logic, user interface, and user commands in a completely decoupled manner.",
  manifestKey: "hooks in index.module.js",
  types: [
    {
      type: "logic_fanout",
      name: "runHook",
      fileExtensions: [".js", ".ts"],
      executionModel: "Fan-out parallel execution. Every registered listener for the hook is executed. Failures are isolated (a thrown error is logged and skipped, never aborting other handlers). Results are aggregated into an array.",
      callingConvention: "const results = await runHook('hook:name', ...args);",
      commonExamples: [
        { name: "stnd:rss:register", description: "Registers custom RSS feeds or items" },
        { name: "astro:config:setup", description: "Configures Astro integrations during build" },
        { name: "astro:build:done", description: "Post-build notifications and asset processing" }
      ]
    },
    {
      type: "logic_pipeline",
      name: "runPipeline",
      fileExtensions: [".js", ".ts"],
      executionModel: "Sequential transformation pipeline. Each registered handler receives the current value and additional arguments, and MUST explicitly return the transformed value. If a handler throws, it is logged and the previous value is passed along.",
      callingConvention: "const finalValue = await runPipeline('hook:name', initialValue, ...args);",
      commonExamples: [
        {
          name: "note:render",
          description: "Inspects and transforms the rendered note descriptor. Used by `password-gate` to encrypt/lock notes, and by `gallery` to inject multi-photo essay structures.",
          requirement: "Handler must return { ...descriptor } or modified descriptor object. Omitting the return breaks the pipeline."
        }
      ]
    },
    {
      type: "ui_slot",
      name: "UI Injection Hook",
      fileExtensions: [".astro", ".svelte", ".md"],
      executionModel: "Declarative component injection into layout slots via <Hook zone='zone:name' props={{ ... }} /> or read from virtual:stnd/components.",
      callingConvention: "<Hook zone='header:top' /> or <Hook zone='stnd:client' props={{ headings }} /> (props are passed to every component registered under the zone)",
      commonExamples: [
        { name: "header:top", description: "Global announcement or banner above header" },
        { name: "header:actions", description: "Right-hand action buttons in header" },
        { name: "footer:bottom", description: "Bottom copyright, credits, or status" },
        { name: "stnd:client", description: "Global client-side dialogs and drop zones (e.g., GlobalDropZone, DialogManager, SelectionToolbar)" },
        { name: "editor-toolbar", description: "Additional toolbar buttons in the note editor" },
        { name: "core:sidebar", description: "stnd.build: the shell's Base layout opens the zone, the manual module fills it with its sidebar — core never imports the manual (Law #4)" }
      ]
    },
    {
      type: "action_extension",
      name: "Action Hook / Command Palette",
      fileExtensions: [".js", ".ts", ".svelte", ".astro"],
      executionModel: "Interactive actions surfaced in Command Palette (Cmd+K / ::) or context selection menus. Classified as action extensions, not general logic hooks.",
      prefixes: ["launcher:", "selection:"],
      suffixes: [":action", ":view"],
      commonExamples: [
        { name: "launcher:action", description: "Registers executable actions in the launcher (e.g., ::resume, ::export, ::cite, ::raw)" },
        { name: "launcher:view", description: "Registers custom modal views inside the launcher" },
        { name: "selection:action", description: "Selection toolbar actions when highlighting text on a note (e.g. quote, cite)" }
      ]
    }
  ],
  rules: [
    {
      id: "server_flag",
      name: "Server-only Flag requirement (server: true)",
      description: "Any logic hook handler that touches server resources (database, D1, env secrets, Node.js filesystem) MUST be declared with `{ entrypoint: '...', server: true }`. Failure to do so will bundle server code into the client build of `virtual:stnd/hooks`, causing Vite client build crashes.",
      example: `{ hooks: { "note:render": { entrypoint: "./hooks/render.js", server: true } } }`
    },
    {
      id: "no_launcher_server_flag",
      name: "No server flag on action extensions",
      description: "Setting `server: true` on an entry classified as `launcher:` or `:action` is a build-time fatal error, because the action extension pool has no SSR/client split.",
      example: "Action handlers must remain client-safe or delegate to API endpoints."
    },
    {
      id: "pipeline_return",
      name: "Explicit Pipeline Return",
      description: "Handlers in runPipeline must return a value. Forgetting to return returns undefined and chokes the subsequent pipeline step.",
      example: "return { ...note, customField };"
    }
  ]
};

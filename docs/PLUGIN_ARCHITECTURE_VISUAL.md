# Plugin Architecture Visual Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     Standard Garden                          │
│                     Plugin Architecture                      │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                   Note Request Flow                          │
└─────────────────────────────────────────────────────────────┘

    User visits /examples/math-example
           ↓
    [...slug].astro page loads
           ↓
    ┌──────────────────────────────┐
    │ 1. Initialize Plugins        │
    │    initializePlugins()       │
    │    - Register all plugins    │
    │    - Sort by priority        │
    └──────────────────────────────┘
           ↓
    ┌──────────────────────────────┐
    │ 2. Fetch & Render Content    │
    │    StandardPress(markdown)   │
    │    - Parse frontmatter       │
    │    - Render markdown to HTML │
    └──────────────────────────────┘
           ↓
    ┌──────────────────────────────┐
    │ 3. Resolve Plugins           │
    │    resolvePlugins(note)      │
    │    - Check each plugin       │
    │    - Call detect() function  │
    │    - Return active plugins   │
    └──────────────────────────────┘
           ↓
    ┌──────────────────────────────┐
    │ 4. Collect Assets            │
    │    collectScripts(plugins)   │
    │    - Gather scripts array    │
    │    - Gather styles array     │
    │    - Deduplicate sources     │
    └──────────────────────────────┘
           ↓
    ┌──────────────────────────────┐
    │ 5. Inject into HTML          │
    │    <link> tags in <head>     │
    │    <script> tags in <body>   │
    └──────────────────────────────┘
           ↓
    Beautiful page with only
    the scripts it needs!


┌─────────────────────────────────────────────────────────────┐
│                   Plugin Structure                           │
└─────────────────────────────────────────────────────────────┘

plugins/
│
├── gardener.js ────────────┐  The orchestrator
│   │                       │
│   ├─ registerPlugin()    │  Add plugin to registry
│   ├─ resolvePlugins()    │  Which plugins are active?
│   ├─ collectScripts()    │  What scripts to load?
│   └─ getAllPlugins()     │  List all registered
│                           │
├── index.js ───────────────┤  Initialization module
│   │                       │
│   └─ initializePlugins() │  Registers all plugins
│                           │
├── core-markdown/ ─────────┤  Required base plugin
│   └── index.js            │
│       ├─ detect: () => true
│       ├─ Component: null
│       ├─ scripts: []
│       └─ metadata: {priority: 0}
│
├── academic-math/ ─────────┤  Math notation plugin
│   └── index.js            │
│       ├─ detect: (fm, content) => ...
│       ├─ Component: null
│       ├─ scripts: [KaTeX CDN]
│       ├─ styles: [KaTeX CSS]
│       └─ metadata: {priority: 10}
│
├── visual-mermaid/ ────────┤  Diagram plugin
│   └── index.js            │
│       ├─ detect: (fm, content) => ...
│       ├─ Component: null
│       ├─ scripts: [Mermaid CDN]
│       └─ metadata: {priority: 20}
│
└── creative-p5/ ───────────┤  Creative coding plugin
    └── index.js            │
        ├─ detect: (fm, content) => ...
        ├─ Component: null
        ├─ scripts: [p5.js CDN]
        └─ metadata: {priority: 30}


┌─────────────────────────────────────────────────────────────┐
│                 Detection Strategies                         │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────┐
│ Frontmatter Flag            │
│ ---                         │
│ type: math                  │
│ ---                         │
│ ✓ Explicit, reliable        │
└─────────────────────────────┘

┌─────────────────────────────┐
│ Code Block Syntax           │
│ ```mermaid                  │
│ graph TD                    │
│   A --> B                   │
│ ```                         │
│ ✓ Clear syntax boundary     │
└─────────────────────────────┘

┌─────────────────────────────┐
│ Content Pattern             │
│ The formula $E = mc^2$...   │
│ ✓ Natural, inline           │
│ ⚠ Requires regex care       │
└─────────────────────────────┘

┌─────────────────────────────┐
│ Function Signatures         │
│ function setup() { ... }    │
│ function draw() { ... }     │
│ ✓ Specific to library       │
│ ⚠ False positive risk       │
└─────────────────────────────┘


┌─────────────────────────────────────────────────────────────┐
│               Performance Comparison                         │
└─────────────────────────────────────────────────────────────┘

BEFORE Plugin System:
┌────────────────────────────────────┐
│ Every Note (Even Plain Text)      │
│ ├─ KaTeX:       ~300KB             │
│ ├─ Mermaid:     ~200KB             │
│ ├─ p5.js:       ~1MB               │
│ └─ Total:       ~1.5MB             │
└────────────────────────────────────┘

AFTER Plugin System:
┌────────────────────────────────────┐
│ Plain Text Note                    │
│ └─ Total:       0KB                │
│    (no extra scripts!)             │
└────────────────────────────────────┘

┌────────────────────────────────────┐
│ Math Note                          │
│ └─ KaTeX only:  ~300KB             │
│    (80% reduction)                 │
└────────────────────────────────────┘

┌────────────────────────────────────┐
│ Diagram Note                       │
│ └─ Mermaid only: ~200KB            │
│    (87% reduction)                 │
└────────────────────────────────────┘


┌─────────────────────────────────────────────────────────────┐
│              Priority System                                 │
└─────────────────────────────────────────────────────────────┘

Priority 0 ──┐  core-markdown (always runs first)
             │
Priority 10 ─┤  academic-math (essential enhancements)
             │
Priority 20 ─┤  visual-mermaid
             │
Priority 30 ─┤  creative-p5 (creative features)
             │
Priority 50+ ┤  experimental / niche features
             │
Priority 99 ─┘  user-installed plugins


┌─────────────────────────────────────────────────────────────┐
│           Adding a New Plugin (5 Steps)                      │
└─────────────────────────────────────────────────────────────┘

Step 1: Create Directory
    mkdir plugins/your-plugin-name/

Step 2: Create index.js
    export const detect = (fm, content) => ...
    export const scripts = [...]
    export const metadata = {...}

Step 3: Register Plugin
    // plugins/index.js
    import * as YourPlugin from './your-plugin-name';
    registerPlugin('your-plugin-name', YourPlugin);

Step 4: Test
    Create test note with frontmatter:
    type: your-type

Step 5: Document
    Add to plugin guide with examples


┌─────────────────────────────────────────────────────────────┐
│                Future Plugin Ideas                           │
└─────────────────────────────────────────────────────────────┘

🎮 game-chess       Chess boards (FEN/PGN)
🎨 visual-3d        Three.js 3D models
📊 data-charts      Chart.js visualizations
🎵 music-abc        ABC music notation
💻 code-shiki       Enhanced syntax highlighting
🗺️  map-leaflet      Interactive maps
⏱️  timeline-vis     Timeline visualizations
🧪 molecule-3dmol   Chemical structures
🎬 video-player     Enhanced video embeds
📐 geometry-geogebra Math visualizations
🎲 game-board       Board game notation
📸 gallery-viewer   Photo gallery components


┌─────────────────────────────────────────────────────────────┐
│                   Key Benefits                               │
└─────────────────────────────────────────────────────────────┘

Performance     Load only what you need
  ↓             80-90% reduction in JavaScript
Safety          Plugin failures are isolated
  ↓             Core markdown always works
Scalability     Add features without core changes
  ↓             5-step process, self-contained
Maintainability Clear structure, easy to remove
  ↓             Self-documenting architecture
```

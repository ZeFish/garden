# Standard Garden Architecture Diagrams

## 🏛️ The Three Layers

```
┌─────────────────────────────────────────────────────┐
│                    FEATURES                         │
│  (Removable Plugins - The Flowers & Fruit)         │
│                                                     │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐        │
│  │  Press   │  │   Gate   │  │ Mycelium │  ...   │
│  │ (render) │  │ (::cmd)  │  │ (network)│        │
│  └──────────┘  └──────────┘  └──────────┘        │
│       ↓              ↓              ↓              │
└───────┼──────────────┼──────────────┼──────────────┘
        ↓              ↓              ↓
┌───────┼──────────────┼──────────────┼──────────────┐
│       ↓              ↓              ↓              │
│                     CORE                           │
│   (Required Kernel - The Roots & Trunk)           │
│                                                    │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐       │
│  │   Auth   │  │ Database │  │ Routing  │       │
│  │ (JWT+OTP)│  │  (D1/R2) │  │  (URLs)  │       │
│  └──────────┘  └──────────┘  └──────────┘       │
│       ↓              ↓              ↓             │
└───────┼──────────────┼──────────────┼─────────────┘
        ↓              ↓              ↓
┌───────┼──────────────┼──────────────┼─────────────┐
│       ↓              ↓              ↓             │
│                    SHARED                         │
│  (Pure Utilities - The Soil)                     │
│                                                   │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐      │
│  │  String  │  │   Date   │  │   Data   │      │
│  │ (slugify)│  │ (format) │  │  (merge) │      │
│  └──────────┘  └──────────┘  └──────────┘      │
│                                                  │
└──────────────────────────────────────────────────┘
```

## 🔗 The Import Rules

```
Features ────┐
             ├──> Can import
             ↓
Core ────────┐
             ├──> Can import
             ↓
Shared ──────X──> Cannot import anything
```

**The Rule**: Lower layers know nothing about upper layers.

---

## 🌳 The Tree Metaphor

```
           🌸 Features 🌸
          (Flowers & Fruit)
         /       |       \
        /        |        \
    Press      Gate    Mycelium
   (render)  (::cmd)  (network)
       \        |        /
        \       |       /
         \      |      /
          ──────┴──────
              Core
          (Roots & Trunk)
              /  \
             /    \
           Auth  Database
          (JWT)   (D1)
            \      /
             \    /
              \  /
            Shared
           (The Soil)
          string, date
```

**The Question**: "If I cut this branch, does the tree die?"
- **YES** → It's a root/trunk (Core)
- **NO** → It's a flower/fruit (Feature)

---

## 📦 Feature Anatomy

Each feature is a **self-contained vertical slice**:

```
features/press/
├── engine.js         # Main logic (markdown → HTML)
├── content.js        # Content utilities
├── styles.css        # Styles (optional)
├── tests/            # Tests (optional)
└── index.js          # Public API

// Public exports (index.js)
export * from './engine.js';
export * from './content.js';

// Usage from outside
import { render, extractTitle } from '@/lib/features/press';
```

**Key Properties**:
- ✅ Everything for the feature in one folder
- ✅ Clear public API via `index.js`
- ✅ Can be deleted without breaking other features
- ✅ Can be extracted to npm package

---

## 🚫 What NOT to Do

### ❌ Feature importing another feature
```javascript
// BAD: features/gate/commands.js
import { render } from '../press/engine.js';  // ❌ NO!

// GOOD: Move shared logic to shared/ or lib/
import { render } from '../../press-api.js';  // ✅ OK
```

### ❌ Business logic in shared/
```javascript
// BAD: shared/note.js
export function calculateContentScore(content) {  // ❌ NO!
  // This is business logic, belongs in features/press/
}

// GOOD: shared/string.js
export function slugify(text) {  // ✅ OK
  // Pure utility, no business logic
}
```

### ❌ Core importing from features
```javascript
// BAD: core/auth/security.js
import { renderEmail } from '../../features/press/engine.js';  // ❌ NO!

// GOOD: Keep core focused
// If you need rendering, pass it as a dependency
```

---

## 🎯 The Dependency Flow

```
Pages/Routes
    ↓
┌───────────────────────┐
│   Import Features     │
│   (press, gate, etc)  │
└───────────────────────┘
    ↓
┌───────────────────────┐
│   Features import     │
│   Core & Shared       │
└───────────────────────┘
    ↓
┌───────────────────────┐
│   Core imports        │
│   Shared only         │
└───────────────────────┘
    ↓
┌───────────────────────┐
│   Shared imports      │
│   Nothing!            │
└───────────────────────┘
```

---

## 📊 Before/After Comparison

### Before (Flat)
```
Everything in lib/
    ↓
Hard to find related code
    ↓
utils.js becomes junk drawer
    ↓
Circular dependencies
    ↓
Scary to make changes
```

### After (Modular)
```
Organized by domain
    ↓
Related code in one folder
    ↓
Clear boundaries
    ↓
No circular dependencies
    ↓
Safe to change/remove features
```

---

## 🧩 The Plugin System

Think of features like browser extensions:

```
┌─────────────────────────────────────┐
│         Standard Garden             │
│           (The Browser)             │
│                                     │
│  ┌──────────────────────────────┐  │
│  │  Press Plugin (Markdown)     │  │
│  └──────────────────────────────┘  │
│                                     │
│  ┌──────────────────────────────┐  │
│  │  Gate Plugin (Commands)      │  │
│  └──────────────────────────────┘  │
│                                     │
│  ┌──────────────────────────────┐  │
│  │  Mycelium Plugin (Network)   │  │
│  └──────────────────────────────┘  │
│                                     │
└─────────────────────────────────────┘
```

**Each plugin**:
- ✅ Can be disabled (delete folder)
- ✅ Has clear boundaries
- ✅ Doesn't know about other plugins
- ✅ Can be distributed separately

---

## 🎓 The Philosophy

> **"The architecture is the documentation."**

When you see the folder structure, you should immediately understand:
- What depends on what
- What can be removed safely
- Where to add new code
- What imports what

**No hidden surprises. No spaghetti. Just clarity.**

---

## 🚀 Future Growth

Adding a new feature is simple:

```
1. Create folder:
   mkdir src/lib/features/my-feature

2. Add your code:
   my-feature/
   ├── MyComponent.svelte
   ├── logic.js
   └── index.js

3. Export public API:
   // index.js
   export * from './logic.js';

4. Use anywhere:
   import { myFunction } from '@/lib/features/my-feature';

5. Done! ✅
```

No need to touch other features. No risk of breaking things. Just add and go.

---

**Remember**: This isn't just a refactoring. It's a **philosophy** of how we build software:

- **Modular** - Features are independent
- **Clear** - Structure shows intent
- **Safe** - Changes are isolated
- **Scalable** - Easy to grow
- **Portable** - Easy to extract

**This is the Standard Garden way.** 🌱

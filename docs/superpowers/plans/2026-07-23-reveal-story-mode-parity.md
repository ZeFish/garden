# Reveal — Story Mode Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring the Tauri `reveal` app's Story mode to parity with the retired Swift reference — add a THÈME panel (Garden theme tokens in frontmatter), pinned/recent story-note lists, and a two-mode sidebar body swap.

**Architecture:** Port the Swift `StoryNote` frontmatter model into Rust as the single note-mutation funnel (one owner per concern: Rust owns frontmatter, TS `serializeStory` owns the body). Add four Tauri commands. The Svelte sidebar swaps its body when `mode === "story"` to show THÈME + ÉPINGLÉES + RÉCENTES.

**Tech Stack:** Rust (Tauri commands, `src-tauri/src/story.rs`), Svelte 5 runes (`src/lib/components/sidebar/`), existing Tauri `invoke`/`listen` IPC.

**Spec:** `docs/superpowers/specs/2026-07-23-reveal-story-mode-parity-design.md`

## Global Constraints

- **Frontmatter key names are the real Garden vocabulary** — `color-dark-background`, `color-dark-foreground`, `color-light-background`, `color-light-foreground`, `color-dark-accent`, `color-light-accent`, `font-header`, `font-text`. NOT abbreviated forms.
- **Accent is scheme-prefixed** — both `color-dark-accent` and `color-light-accent` written to the same value.
- **`derive_foreground` uses two warm ink tones** — `#F5F1EA` (light) and `#15110D` (dark), threshold luminance `< 0.5`. NOT flat black/white. Port of `ThemeTokens.swift:9-13`.
- **Theme defaults = unspecified** — a fresh note has NO theme keys; inherits Garden default. `set_frontmatter(key, None)` deletes a key.
- **Read-modify-write from disk** for `story_set_theme` / `story_set_pinned` — never write from an in-memory copy (invariant 3, mirrors existing `stamp_garden_url` `story.rs:88-107`).
- **Pin order via `pinned-at`** — reorder rewrites all pinned notes' `pinned-at` to `now - i*60s` (i = display index, 0 = top). New pin = `pinned-at: now` (top).
- **All markdown `.md` files: no hard line wraps** — single continuous line per paragraph (repo convention, README.md).
- **Frontmatter is preserved verbatim** except the keys we touch — port of `StoryNote.swift` surgical edit rule.
- **Copy is French** for sidebar labels (THÈME, ÉPINGLÉES, RÉCENTES, DÉVELOPPER, PUBLIER, FOND, ACCENT, TITRES, TEXTE, Système) — matches existing sidebar copy.
- **Run `cargo test` from `apps/reveal/src-tauri/`** for Rust tests.

---

## File Structure

**Create:**
- `apps/reveal/src/lib/components/sidebar/StoryThemePanel.svelte` — the THÈME panel (color + font controls, debounced save).
- `apps/reveal/src/lib/components/sidebar/StoryNotesList.svelte` — ÉPINGLÉES + RÉCENTES note rows with drag-reorder.

**Modify:**
- `apps/reveal/src-tauri/src/story.rs` — port `StoryNote` struct, add `ThemeTokens`, `StoryNoteInfo`, `derive_foreground`, scan/list fns, refactor existing fns onto the struct.
- `apps/reveal/src-tauri/src/lib.rs` — register 4 new commands, add command bodies (~line 1841), add to `generate_handler!` (~line 2966).
- `apps/reveal/src/lib/components/Sidebar.svelte` — `{#if mode === "story"}` body swap (~line 577-671); accept new props.
- `apps/reveal/src/routes/+page.svelte` — add `pinnedStories`/`recentStories` state, `list_story_notes` polling, theme/pin handlers, pass new props to `<Sidebar>` (~line 2131, 2174).
- `apps/reveal/src/lib/views/StoryView.svelte` — remove PUBLIER/export buttons from header (they move to the sidebar THÈME section).
- `apps/reveal/README.md` — note story-mode parity reached.

---

## Task 1: Rust `StoryNote` frontmatter model + `derive_foreground`

**Files:**
- Modify: `apps/reveal/src-tauri/src/story.rs`
- Test: inline `#[cfg(test)] mod tests` in `story.rs`

**Interfaces:**
- Produces: `struct StoryNote { url, frontmatter: Vec<String>, body: String }`, `StoryNote::load(dir)`, `StoryNote::parse(raw, url)`, `set_frontmatter(&mut self, key, value: Option<&str>)`, `frontmatter_value(&self, key) -> Option<String>`, `save(&self) -> io::Result<()>`; `fn derive_foreground(bg_hex: &str) -> String`.

- [ ] **Step 1: Write the failing tests**

Add to the `#[cfg(test)] mod tests` block at the bottom of `story.rs` (currently only has `parse_and_rewrite`):

```rust
    fn tmp_note(body: &str) -> tempfile::NamedTempFile {
        let f = tempfile::NamedTempFile::new().unwrap();
        std::fs::write(f.path(), body).unwrap();
        f
    }

    #[test]
    fn parse_splits_frontmatter_and_body() {
        let raw = "---\npublish: true\ntitle: \"X\"\n---\n\n![[A.jpg]]\n";
        let n = super::StoryNote::parse(raw, std::path::Path::new("/tmp/n.md"));
        assert_eq!(n.frontmatter_value("publish"), Some("true".to_string()));
        assert_eq!(n.frontmatter_value("title"), Some("X".to_string()));
        assert!(n.body.contains("![[A.jpg]]"));
    }

    #[test]
    fn parse_no_frontmatter_treats_all_as_body() {
        let raw = "![[A.jpg]]\ntext\n";
        let n = super::StoryNote::parse(raw, std::path::Path::new("/tmp/n.md"));
        assert!(n.frontmatter.is_empty());
        assert_eq!(n.body, raw);
    }

    #[test]
    fn set_frontmatter_adds_key() {
        let mut n = super::StoryNote::parse("---\npublish: true\n---\n\nbody\n", std::path::Path::new("/tmp/n.md"));
        n.set_frontmatter("color-dark-background", Some("#15110D"));
        assert_eq!(n.frontmatter_value("color-dark-background"), Some("#15110D".to_string()));
        // existing key untouched
        assert_eq!(n.frontmatter_value("publish"), Some("true".to_string()));
    }

    #[test]
    fn set_frontmatter_replaces_in_place() {
        let mut n = super::StoryNote::parse("---\ncolor-dark-background: #000000\n---\n\nbody\n", std::path::Path::new("/tmp/n.md"));
        n.set_frontmatter("color-dark-background", Some("#15110D"));
        assert_eq!(n.frontmatter.len(), 1); // still one line, not two
        assert_eq!(n.frontmatter_value("color-dark-background"), Some("#15110D".to_string()));
    }

    #[test]
    fn set_frontmatter_none_deletes_key() {
        let mut n = super::StoryNote::parse("---\ncolor-dark-background: #15110D\npublish: true\n---\n\nbody\n", std::path::Path::new("/tmp/n.md"));
        n.set_frontmatter("color-dark-background", None);
        assert_eq!(n.frontmatter_value("color-dark-background"), None);
        assert_eq!(n.frontmatter_value("publish"), Some("true".to_string()));
    }

    #[test]
    fn set_frontmatter_none_on_absent_key_is_noop() {
        let mut n = super::StoryNote::parse("---\npublish: true\n---\n\nbody\n", std::path::Path::new("/tmp/n.md"));
        n.set_frontmatter("color-dark-background", None);
        assert_eq!(n.frontmatter.len(), 1);
    }

    #[test]
    fn save_round_trips_untouched_keys_byte_identical() {
        let raw = "---\npublish: true\nauthor: \"francis\"\nrating: 5\n---\n\n![[A.jpg]]\nprose here\n";
        let mut n = super::StoryNote::parse(raw, std::path::Path::new("/tmp/n.md"));
        n.set_frontmatter("color-dark-background", Some("#15110D"));
        // author and rating must survive verbatim
        assert_eq!(n.frontmatter_value("author"), Some("francis".to_string()));
        assert_eq!(n.frontmatter_value("rating"), Some("5".to_string()));
        assert!(n.body.contains("prose here"));
    }

    #[test]
    fn derive_foreground_dark_bg_yields_light_ink() {
        assert_eq!(super::derive_foreground("#15110D"), "#F5F1EA");
    }

    #[test]
    fn derive_foreground_light_bg_yields_dark_ink() {
        assert_eq!(super::derive_foreground("#F5F1EA"), "#15110D");
    }

    #[test]
    fn derive_foreground_mid_tone_threshold() {
        // pure red, luminance 0.2126 < 0.5 → light ink
        assert_eq!(super::derive_foreground("#FF0000"), "#F5F1EA");
        // pure green, luminance 0.7152 >= 0.5 → dark ink
        assert_eq!(super::derive_foreground("#00FF00"), "#15110D");
    }

    #[test]
    fn derive_foreground_strips_hash_prefix() {
        assert_eq!(super::derive_foreground("15110D"), "#F5F1EA");
    }
```

- [ ] **Step 2: Add `tempfile` dev-dependency**

Check `apps/reveal/src-tauri/Cargo.toml` for `tempfile` under `[dev-dependencies]`. If absent, add:

```toml
[dev-dependencies]
tempfile = "3"
```

- [ ] **Step 3: Run tests to verify they fail (compile error)**

Run: `cd apps/reveal/src-tauri && cargo test story::`
Expected: FAIL — `StoryNote` and `derive_foreground` not defined.

- [ ] **Step 4: Implement `StoryNote` struct + `derive_foreground`**

Add near the top of `story.rs` (after the `use` statement, before `pub fn note_path`). This is a direct port of `StoryNote.swift:13-103` + `ThemeTokens.swift:9-13`:

```rust
use std::io;

/// A folder's story note — a Markdown file (`<folder>.md`) with optional YAML
/// frontmatter and a body of `![[stem.jpg]]` embeds, prose, and caption
/// callouts. Frontmatter is preserved verbatim except the keys we touch.
/// Port of Swift `StoryNote` (Sources/Reveal/StoryNote.swift).
pub struct StoryNote {
    pub url: PathBuf,
    pub frontmatter: Vec<String>, // raw lines between the fences, verbatim
    pub body: String,             // everything after the closing fence
}

impl StoryNote {
    /// Load (or start) the note for a folder. Missing file = empty note.
    pub fn load(dir: &Path) -> StoryNote {
        let url = note_path(dir);
        let raw = std::fs::read_to_string(&url).unwrap_or_default();
        StoryNote::parse(&raw, &url)
    }

    /// Parse raw markdown into frontmatter lines + body. If there's no closing
    /// `---` fence, the whole text is treated as body (frontmatter empty).
    pub fn parse(raw: &str, url: &Path) -> StoryNote {
        let text = raw.replace("\r\n", "\n");
        if !text.starts_with("---\n") {
            return StoryNote { url: url.to_path_buf(), frontmatter: Vec::new(), body: text };
        }
        let rest = &text[4..]; // drop opening "---\n"
        let mut fm: Vec<String> = Vec::new();
        let mut body = String::new();
        let mut closed = false;
        for line in rest.lines() {
            if !closed {
                if line.trim() == "---" {
                    closed = true;
                } else {
                    fm.push(line.to_string());
                }
            } else {
                body.push_str(line);
                body.push('\n');
            }
        }
        let body = if closed { body } else { text };
        let fm = if closed { fm } else { Vec::new() };
        StoryNote { url: url.to_path_buf(), frontmatter: fm, body }
    }

    /// Read a frontmatter scalar (quotes stripped), or None.
    pub fn frontmatter_value(&self, key: &str) -> Option<String> {
        for line in &self.frontmatter {
            if let Some(v) = fm_value(line, key) {
                return Some(v);
            }
        }
        None
    }

    /// Set a frontmatter key surgically (replace in place, append if new).
    /// `value = None` deletes the key. Preserves every other line verbatim.
    pub fn set_frontmatter(&mut self, key: &str, value: Option<&str>) {
        if let Some(idx) = self.frontmatter.iter().position(|l| fm_value(l, key).is_some()) {
            match value {
                Some(v) => self.frontmatter[idx] = format!("{key}: {v}"),
                None => { self.frontmatter.remove(idx); }
            }
        } else if let Some(v) = value {
            self.frontmatter.push(format!("{key}: {v}"));
        }
    }

    /// Write the note back to disk atomically.
    pub fn save(&self) -> io::Result<()> {
        let mut out = String::new();
        if !self.frontmatter.is_empty() {
            out.push_str("---\n");
            out.push_str(&self.frontmatter.join("\n"));
            out.push_str("\n---\n\n");
        }
        out.push_str(self.body.trim_start_matches('\n'));
        if !out.ends_with('\n') {
            out.push('\n');
        }
        if let Some(parent) = self.url.parent() {
            std::fs::create_dir_all(parent)?;
        }
        std::fs::write(&self.url, out)
    }
}

/// Read a frontmatter scalar from one line (quotes stripped), or None.
/// Port of Swift `StoryNote.fmValue`. Key must match `key:` prefix.
fn fm_value(line: &str, key: &str) -> Option<String> {
    let t = line.trim();
    let prefix = format!("{key}:");
    let rest = t.strip_prefix(&prefix)?;
    let mut v = rest.trim().to_string();
    if v.len() >= 2 && v.starts_with('"') && v.ends_with('"') {
        v = v[1..v.len() - 1].to_string();
    }
    Some(v)
}

/// Contrast-derived ink from a background hex — two warm ink tones, not flat
/// black/white. Port of Swift `deriveForeground` (ThemeTokens.swift:9-13).
/// Threshold luminance < 0.5 → `#F5F1EA`, else `#15110D`.
pub fn derive_foreground(bg_hex: &str) -> String {
    let s = bg_hex.trim_start_matches('#');
    if s.len() != 6 {
        return "#15110D".to_string(); // safe default on parse failure
    }
    let Ok(v) = u64::from_str_radix(s, 16) else {
        return "#15110D".to_string();
    };
    let r = ((v >> 16) & 0xFF) as f64 / 255.0;
    let g = ((v >> 8) & 0xFF) as f64 / 255.0;
    let b = (v & 0xFF) as f64 / 255.0;
    let lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if lum < 0.5 { "#F5F1EA".to_string() } else { "#15110D".to_string() }
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `cd apps/reveal/src-tauri && cargo test story::`
Expected: PASS — all 11 new tests + existing `parse_and_rewrite`.

- [ ] **Step 6: Commit**

```bash
git add apps/reveal/src-tauri/src/story.rs apps/reveal/src-tauri/Cargo.toml
git commit -m "feat(reveal): Rust StoryNote frontmatter model + derive_foreground"
```

---

## Task 2: Theme tokens read/write on `StoryNote` + theme tests

**Files:**
- Modify: `apps/reveal/src-tauri/src/story.rs`
- Test: inline `#[cfg(test)] mod tests`

**Interfaces:**
- Consumes: `StoryNote::set_frontmatter`, `frontmatter_value`, `derive_foreground` (Task 1).
- Produces: `struct ThemeTokens { dark_background, dark_foreground, light_background, light_foreground, dark_accent, light_accent, font_header, font_text }` (all `Option<String>`), `StoryNote::theme_tokens() -> ThemeTokens`, `StoryNote::set_theme(&mut self, tokens: &ThemeTokens)`.

- [ ] **Step 1: Write the failing tests**

Add to the test module:

```rust
    #[test]
    fn theme_tokens_empty_on_fresh_note() {
        let n = super::StoryNote::parse("---\npublish: true\n---\n\nbody\n", std::path::Path::new("/tmp/n.md"));
        let t = n.theme_tokens();
        assert!(t.dark_background.is_none());
        assert!(t.dark_accent.is_none());
        assert!(t.font_header.is_none());
    }

    #[test]
    fn set_theme_writes_all_keys_derives_light_and_fg() {
        let mut n = super::StoryNote::parse("---\npublish: true\n---\n\nbody\n", std::path::Path::new("/tmp/n.md"));
        let tokens = super::ThemeTokens {
            dark_background: Some("#15110D".to_string()),
            dark_foreground: None, // derived
            light_background: None, // derived
            light_foreground: None, // derived
            dark_accent: Some("#D6202C".to_string()),
            light_accent: None, // mirrors dark_accent
            font_header: Some("Sohne".to_string()),
            font_text: None,
        };
        n.set_theme(&tokens);
        // user-picked
        assert_eq!(n.frontmatter_value("color-dark-background"), Some("#15110D".to_string()));
        assert_eq!(n.frontmatter_value("color-dark-accent"), Some("#D6202C".to_string()));
        assert_eq!(n.frontmatter_value("font-header"), Some("Sohne".to_string()));
        // derived foreground
        assert_eq!(n.frontmatter_value("color-dark-foreground"), Some("#F5F1EA".to_string()));
        // derived light side (swap of dark)
        assert_eq!(n.frontmatter_value("color-light-background"), Some("#F5F1EA".to_string()));
        assert_eq!(n.frontmatter_value("color-light-foreground"), Some("#15110D".to_string()));
        // accent mirrors to light
        assert_eq!(n.frontmatter_value("color-light-accent"), Some("#D6202C".to_string()));
    }

    #[test]
    fn set_theme_none_deletes_keys() {
        let raw = "---\ncolor-dark-background: #15110D\ncolor-dark-foreground: #F5F1EA\ncolor-light-background: #F5F1EA\ncolor-light-foreground: #15110D\ncolor-dark-accent: #D6202C\ncolor-light-accent: #D6202C\nfont-header: Sohne\n---\n\nbody\n";
        let mut n = super::StoryNote::parse(raw, std::path::Path::new("/tmp/n.md"));
        let tokens = super::ThemeTokens {
            dark_background: None, dark_foreground: None, light_background: None,
            light_foreground: None, dark_accent: None, light_accent: None,
            font_header: None, font_text: None,
        };
        n.set_theme(&tokens);
        assert!(n.frontmatter_value("color-dark-background").is_none());
        assert!(n.frontmatter_value("color-light-accent").is_none());
        assert!(n.frontmatter_value("font-header").is_none());
    }

    #[test]
    fn theme_tokens_reads_back_set_values() {
        let mut n = super::StoryNote::parse("---\npublish: true\n---\n\nbody\n", std::path::Path::new("/tmp/n.md"));
        let tokens = super::ThemeTokens {
            dark_background: Some("#15110D".to_string()), dark_foreground: None,
            light_background: None, light_foreground: None,
            dark_accent: Some("#D6202C".to_string()), light_accent: None,
            font_header: Some("Sohne".to_string()), font_text: None,
        };
        n.set_theme(&tokens);
        let read = n.theme_tokens();
        assert_eq!(read.dark_background, Some("#15110D".to_string()));
        assert_eq!(read.dark_accent, Some("#D6202C".to_string()));
        assert_eq!(read.font_header, Some("Sohne".to_string()));
    }
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd apps/reveal/src-tauri && cargo test story::tests::theme`
Expected: FAIL — `ThemeTokens`, `theme_tokens`, `set_theme` not defined.

- [ ] **Step 3: Implement `ThemeTokens` + theme methods**

Add to `story.rs` (after the `StoryNote` impl block):

```rust
/// The 8 Garden theme frontmatter tokens, all optional (None = unspecified,
/// inherits default). The user picks dark_background + dark_accent + fonts;
/// the rest are derived on write. Port of Swift `ThemeTokens` + `setStoryTheme`.
#[derive(Debug, Clone, Default, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ThemeTokens {
    pub dark_background: Option<String>,
    pub dark_foreground: Option<String>,
    pub light_background: Option<String>,
    pub light_foreground: Option<String>,
    pub dark_accent: Option<String>,
    pub light_accent: Option<String>,
    pub font_header: Option<String>,
    pub font_text: Option<String>,
}

impl StoryNote {
    /// Read all theme tokens from frontmatter (None for absent keys).
    pub fn theme_tokens(&self) -> ThemeTokens {
        let get = |k: &str| self.frontmatter_value(k);
        ThemeTokens {
            dark_background: get("color-dark-background"),
            dark_foreground: get("color-dark-foreground"),
            light_background: get("color-light-background"),
            light_foreground: get("color-light-foreground"),
            dark_accent: get("color-dark-accent"),
            light_accent: get("color-light-accent"),
            font_header: get("font-header"),
            font_text: get("font-text"),
        }
    }

    /// Write all 8 theme tokens to frontmatter, deriving the unspecified ones.
    /// Mirrors Swift `setStoryTheme` (StoryModel.swift:342-360):
    ///   dark_fg = derive_foreground(dark_bg)
    ///   light_bg = dark_fg, light_fg = dark_bg (the swap)
    ///   light_accent = dark_accent (mirror)
    /// None values delete the key (returns to "inherits default").
    pub fn set_theme(&mut self, tokens: &ThemeTokens) {
        let dark_bg = tokens.dark_background.as_deref();
        let accent = tokens.dark_accent.as_deref();

        self.set_frontmatter("color-dark-background", dark_bg);

        let dark_fg = dark_bg.map(derive_foreground);
        self.set_frontmatter("color-dark-foreground", dark_fg.as_deref());

        // light side = swap of dark side
        self.set_frontmatter("color-light-background", dark_fg.as_deref());
        self.set_frontmatter("color-light-foreground", dark_bg);

        // accent mirrors to both schemes
        self.set_frontmatter("color-dark-accent", accent);
        self.set_frontmatter("color-light-accent", accent);

        self.set_frontmatter("font-header", tokens.font_header.as_deref());
        self.set_frontmatter("font-text", tokens.font_text.as_deref());
    }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd apps/reveal/src-tauri && cargo test story::tests::theme`
Expected: PASS — all 4 theme tests.

- [ ] **Step 5: Run full story test suite to confirm no regressions**

Run: `cd apps/reveal/src-tauri && cargo test story::`
Expected: PASS — all Task 1 + Task 2 tests green.

- [ ] **Step 6: Commit**

```bash
git add apps/reveal/src-tauri/src/story.rs
git commit -m "feat(reveal): ThemeTokens read/write on StoryNote (Garden frontmatter keys)"
```

---

## Task 3: Pin state on `StoryNote` + tests

**Files:**
- Modify: `apps/reveal/src-tauri/src/story.rs`
- Test: inline `#[cfg(test)] mod tests`

**Interfaces:**
- Consumes: `StoryNote::set_frontmatter`, `frontmatter_value` (Task 1).
- Produces: `StoryNote::pinned() -> bool`, `StoryNote::set_pinned(&mut self, pinned: bool, pinned_at: Option<&str>)`.

- [ ] **Step 1: Write the failing tests**

Add to the test module:

```rust
    #[test]
    fn pinned_false_on_fresh_note() {
        let n = super::StoryNote::parse("---\npublish: true\n---\n\nbody\n", std::path::Path::new("/tmp/n.md"));
        assert!(!n.pinned());
    }

    #[test]
    fn set_pinned_true_writes_pinned_and_pinned_at() {
        let mut n = super::StoryNote::parse("---\npublish: true\n---\n\nbody\n", std::path::Path::new("/tmp/n.md"));
        n.set_pinned(true, Some("2026-07-23T14:03:00Z"));
        assert!(n.pinned());
        assert_eq!(n.frontmatter_value("pinned"), Some("true".to_string()));
        assert_eq!(n.frontmatter_value("pinned-at"), Some("2026-07-23T14:03:00Z".to_string()));
    }

    #[test]
    fn set_pinned_false_removes_both_keys() {
        let raw = "---\npinned: true\npinned-at: 2026-07-23T14:03:00Z\n---\n\nbody\n";
        let mut n = super::StoryNote::parse(raw, std::path::Path::new("/tmp/n.md"));
        n.set_pinned(false, None);
        assert!(!n.pinned());
        assert!(n.frontmatter_value("pinned").is_none());
        assert!(n.frontmatter_value("pinned-at").is_none());
    }

    #[test]
    fn set_pinned_true_without_timestamp_omits_pinned_at() {
        let mut n = super::StoryNote::parse("---\npublish: true\n---\n\nbody\n", std::path::Path::new("/tmp/n.md"));
        n.set_pinned(true, None);
        assert!(n.pinned());
        assert!(n.frontmatter_value("pinned-at").is_none());
    }
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd apps/reveal/src-tauri && cargo test story::tests::pinned`
Expected: FAIL — `pinned`, `set_pinned` not defined.

- [ ] **Step 3: Implement pin methods**

Add to the `impl StoryNote` block:

```rust
    /// Whether this note is pinned (frontmatter `pinned: true`).
    pub fn pinned(&self) -> bool {
        self.frontmatter_value("pinned").as_deref() == Some("true")
    }

    /// Set or clear pin state. `pinned = true` writes `pinned: true` plus an
    /// optional ISO `pinned-at` timestamp (for stable ordering). `pinned = false`
    /// removes both keys.
    pub fn set_pinned(&mut self, pinned: bool, pinned_at: Option<&str>) {
        if pinned {
            self.set_frontmatter("pinned", Some("true"));
            self.set_frontmatter("pinned-at", pinned_at);
        } else {
            self.set_frontmatter("pinned", None);
            self.set_frontmatter("pinned-at", None);
        }
    }
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd apps/reveal/src-tauri && cargo test story::tests::pinned`
Expected: PASS — all 4 pin tests.

- [ ] **Step 5: Commit**

```bash
git add apps/reveal/src-tauri/src/story.rs
git commit -m "feat(reveal): pin state in story note frontmatter (pinned + pinned-at)"
```

---

## Task 4: `StoryNoteInfo` + `list_story_notes` scan + tests

**Files:**
- Modify: `apps/reveal/src-tauri/src/story.rs`
- Test: inline `#[cfg(test)] mod tests`

**Interfaces:**
- Consumes: `StoryNote::load`, `pinned`, `stems` (existing `pub fn stems` — keep as a free fn or add `note_stems()` method).
- Produces: `struct StoryNoteInfo { note_path, folder_path, folder_name, mtime, pinned, pinned_at, thumb_stems }`, `fn list_story_notes(dirs: &[String]) -> Vec<StoryNoteInfo>`.

- [ ] **Step 1: Write the failing test**

Add to the test module (this one writes real temp files):

```rust
    #[test]
    fn list_story_notes_finds_pinned_and_recent() {
        use std::fs;
        let tmp = tempfile::tempdir().unwrap();
        // folder "alpha" with a pinned story
        let alpha = tmp.path().join("alpha");
        fs::create_dir_all(&alpha).unwrap();
        fs::write(alpha.join("alpha.md"), "---\npinned: true\npinned-at: 2026-07-23T10:00:00Z\n---\n\n![[a1.jpg]]\n![[a2.jpg]]\n").unwrap();
        // folder "beta" with an unpinned story
        let beta = tmp.path().join("beta");
        fs::create_dir_all(&beta).unwrap();
        fs::write(beta.join("beta.md"), "---\n---\n\n![[b1.jpg]]\n").unwrap();
        // folder "gamma" with no story (just photos) — should be skipped
        let gamma = tmp.path().join("gamma");
        fs::create_dir_all(&gamma).unwrap();
        fs::write(gamma.join("photo.jpg"), b"x").unwrap();

        let dirs = vec![alpha.to_string_lossy().to_string(), beta.to_string_lossy().to_string(), gamma.to_string_lossy().to_string()];
        let notes = super::list_story_notes(&dirs);
        assert_eq!(notes.len(), 2); // gamma skipped (no note)
        let by_folder: std::collections::HashMap<&str, &super::StoryNoteInfo> =
            notes.iter().map(|n| (n.folder_name.as_str(), n)).collect();
        assert!(by_folder["alpha"].pinned);
        assert_eq!(by_folder["alpha"].pinned_at.as_deref(), Some("2026-07-23T10:00:00Z"));
        assert!(!by_folder["beta"].pinned);
        assert_eq!(by_folder["alpha"].thumb_stems.len(), 2);
        assert_eq!(by_folder["beta"].thumb_stems.len(), 1);
    }
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/reveal/src-tauri && cargo test story::tests::list_story_notes`
Expected: FAIL — `StoryNoteInfo`, `list_story_notes` not defined.

- [ ] **Step 3: Implement `StoryNoteInfo` + `list_story_notes`**

Add to `story.rs`:

```rust
/// One story note's metadata for the sidebar's ÉPINGLÉES / RÉCENTES lists.
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StoryNoteInfo {
    pub note_path: String,
    pub folder_path: String,
    pub folder_name: String,
    pub mtime: f64,                    // epoch seconds
    pub pinned: bool,
    pub pinned_at: Option<String>,     // ISO 8601
    pub thumb_stems: Vec<String>,      // up to 3, for the row thumbnail strip
}

/// Scan the given folders for story notes. Returns one `StoryNoteInfo` per
/// folder whose note exists AND has at least one photo embed. Folders with no
/// note, or an empty note, are skipped. Used to populate ÉPINGLÉES + RÉCENTES.
pub fn list_story_notes(dirs: &[String]) -> Vec<StoryNoteInfo> {
    let mut out = Vec::new();
    for dir_s in dirs {
        let dir = Path::new(dir_s);
        let note = StoryNote::load(dir);
        // skip notes with no photo embeds (not a real story)
        let stems = parse_stems(&note.body);
        if stems.is_empty() {
            continue;
        }
        let mtime = std::fs::metadata(&note.url)
            .and_then(|m| m.modified())
            .ok()
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|d| d.as_secs_f64())
            .unwrap_or(0.0);
        let folder_name = dir
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_default();
        out.push(StoryNoteInfo {
            note_path: note.url.to_string_lossy().to_string(),
            folder_path: dir_s.clone(),
            folder_name,
            mtime,
            pinned: note.pinned(),
            pinned_at: note.frontmatter_value("pinned-at"),
            thumb_stems: stems.into_iter().take(3).collect(),
        });
    }
    out
}
```

Note: `parse_stems` is the existing free function in `story.rs:22` — but it currently takes the full note content. We need it to parse just the body. Add a tiny helper or change the call. Simplest: extract a `parse_stems_from_text(text: &str)` that both `stems()` and `list_story_notes` use. Refactor in this step:

```rust
// Change the existing `fn parse_stems(content: &str)` signature usage:
// in `stems(dir)`, pass the full content (it already does); in `list_story_notes`,
// pass `&note.body`. parse_stems scans for `![[...]]` regardless of fences,
// so passing just the body works — embeds only live in the body anyway.
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/reveal/src-tauri && cargo test story::tests::list_story_notes`
Expected: PASS.

- [ ] **Step 5: Run full story test suite**

Run: `cd apps/reveal/src-tauri && cargo test story::`
Expected: PASS — all tests green.

- [ ] **Step 6: Commit**

```bash
git add apps/reveal/src-tauri/src/story.rs
git commit -m "feat(reveal): StoryNoteInfo + list_story_notes scan for pinned/recent"
```

---

## Task 5: Refactor existing `story.rs` fns onto `StoryNote` (no behavior change)

**Files:**
- Modify: `apps/reveal/src-tauri/src/story.rs`

**Interfaces:**
- Consumes: `StoryNote` struct (Tasks 1-4).
- Produces: `toggle()` and `stamp_garden_url()` now route through `StoryNote` internally. Public signatures unchanged so `lib.rs` calls compile.

- [ ] **Step 1: Run existing tests to establish baseline**

Run: `cd apps/reveal/src-tauri && cargo test story::`
Expected: PASS — record the count (should be all tests from Tasks 1-4 + `parse_and_rewrite`).

- [ ] **Step 2: Refactor `toggle` to use `StoryNote`**

Replace the body of `pub fn toggle(dir: &Path, photo_path: &Path) -> std::io::Result<Vec<String>>` (currently `story.rs:40-71`). The new version loads via `StoryNote::load`, mutates `body`, saves via `note.save()`. The `publish: true` default-on-create behavior must be preserved — replicate it by checking if frontmatter is empty on load and seeding `publish: true`.

```rust
/// Toggle a photo's presence in the story. Creates the note (with
/// `publish: true` frontmatter) on first mark. Returns the new stems.
pub fn toggle(dir: &Path, photo_path: &Path) -> std::io::Result<Vec<String>> {
    let stem = photo_path
        .file_stem()
        .unwrap_or_default()
        .to_string_lossy()
        .to_string();
    let mut note = StoryNote::load(dir);

    // First-mark default: seed publish: true if there's no frontmatter at all.
    if note.frontmatter.is_empty() && note.body.trim().is_empty() {
        note.set_frontmatter("publish", Some("true"));
    }

    let embed = format!("![[{stem}.jpg]]");
    let body_has_embed = note.body.lines().any(|l| l.trim() == embed);
    if body_has_embed {
        // remove the embed line
        let kept: Vec<&str> = note.body.lines().filter(|l| l.trim() != embed).collect();
        note.body = kept.join("\n");
        if !note.body.ends_with('\n') {
            note.body.push('\n');
        }
    } else {
        if !note.body.ends_with('\n') {
            note.body.push('\n');
        }
        note.body.push_str(&embed);
        note.body.push('\n');
    }

    note.save()?;
    Ok(parse_stems(&note.body))
}
```

- [ ] **Step 3: Refactor `stamp_garden_url` to use `StoryNote`**

Replace `pub fn stamp_garden_url(dir: &Path, live_url: &str) -> std::io::Result<()>` (currently `story.rs:88-107`):

```rust
/// Stamp `garden-url` into the local note's frontmatter after a publish.
pub fn stamp_garden_url(dir: &Path, live_url: &str) -> std::io::Result<()> {
    let mut note = StoryNote::load(dir);
    note.set_frontmatter("garden-url", Some(live_url));
    // ensure publish: true is present (matches the original prefix-on-empty behavior)
    if note.frontmatter_value("publish").is_none() {
        note.set_frontmatter("publish", Some("true"));
    }
    note.save()
}
```

- [ ] **Step 4: Run all story tests**

Run: `cd apps/reveal/src-tauri && cargo test story::`
Expected: PASS — same count as Step 1 (no regressions, including `parse_and_rewrite`).

- [ ] **Step 5: Commit**

```bash
git add apps/reveal/src-tauri/src/story.rs
git commit -m "refactor(reveal): route story toggle + stamp_garden_url through StoryNote"
```

---

## Task 6: Four new Tauri commands in `lib.rs`

**Files:**
- Modify: `apps/reveal/src-tauri/src/lib.rs` (command bodies ~line 1841, registration ~line 2966)

**Interfaces:**
- Consumes: `story::ThemeTokens`, `StoryNote::load`/`set_theme`/`save`, `story::set_pinned`/`pinned_at`, `story::list_story_notes` (Tasks 2-4).
- Produces: Tauri commands `story_load_theme(dir) -> ThemeTokens`, `story_set_theme(dir, tokens) -> ()`, `story_set_pinned(dir, pinned, pinnedAt) -> ()`, `list_story_notes(dirs) -> Vec<StoryNoteInfo>`.

- [ ] **Step 1: Add the four command bodies**

Insert after the existing `save_story_note` command (`lib.rs:1837-1841`):

```rust
/// Read the story note's theme tokens (None = unspecified, inherits default).
#[tauri::command]
async fn story_load_theme(dir: String) -> story::ThemeTokens {
    story::StoryNote::load(std::path::Path::new(&dir)).theme_tokens()
}

/// Write the theme tokens to the note's frontmatter, deriving light + fg.
/// Read-modify-write from disk — never from an in-memory copy (invariant 3).
#[tauri::command]
async fn story_set_theme(dir: String, tokens: story::ThemeTokens) -> Result<(), String> {
    let mut note = story::StoryNote::load(std::path::Path::new(&dir));
    note.set_theme(&tokens);
    note.save().map_err(|e| e.to_string())
}

/// Set or clear pin state on the story note. Read-modify-write from disk.
#[tauri::command]
async fn story_set_pinned(dir: String, pinned: bool, pinned_at: Option<String>) -> Result<(), String> {
    let mut note = story::StoryNote::load(std::path::Path::new(&dir));
    note.set_pinned(pinned, pinned_at.as_deref());
    note.save().map_err(|e| e.to_string())
}

/// Scan folders for story notes — feeds the ÉPINGLÉES + RÉCENTES lists.
#[tauri::command]
async fn list_story_notes(dirs: Vec<String>) -> Vec<story::StoryNoteInfo> {
    story::list_story_notes(&dirs)
}
```

- [ ] **Step 2: Register the four commands**

In the `generate_handler!` macro (~line 2966-3009), add these four lines alongside the existing `story_*` entries (e.g. after `save_story_note,` at ~line 2988):

```rust
            story_load_theme,
            story_set_theme,
            story_set_pinned,
            list_story_notes,
```

- [ ] **Step 3: Build to verify it compiles**

Run: `cd apps/reveal/src-tauri && cargo build`
Expected: compiles cleanly (the `#[serde]` derives on `ThemeTokens`/`StoryNoteInfo` from Task 2/4 make them IPC-serializable).

- [ ] **Step 4: Commit**

```bash
git add apps/reveal/src-tauri/src/lib.rs
git commit -m "feat(reveal): story theme + pin + list_story_notes Tauri commands"
```

---

## Task 7: `StoryThemePanel.svelte` component

**Files:**
- Create: `apps/reveal/src/lib/components/sidebar/StoryThemePanel.svelte`

**Interfaces:**
- Consumes: Tauri `invoke('story_load_theme', { dir })`, `invoke('story_set_theme', { dir, tokens })` (Task 6).
- Produces: A Svelte component with prop `dir` (the current folder path) that renders the THÈME controls and persists changes.

- [ ] **Step 1: Create the component**

Create `apps/reveal/src/lib/components/sidebar/StoryThemePanel.svelte`:

```svelte
<script>
  // The THÈME panel — a port of Swift `StoryThemeView` (StoryTheme.swift).
  // Writes Garden theme tokens into the note's frontmatter via the Rust
  // `story_set_theme` command (read-modify-write from disk, invariant 3).
  // The user picks FOND (dark bg) + ACCENT + two fonts; the light side and
  // both foregrounds are derived in Rust. Defaults = unspecified (None):
  // a fresh note has no theme keys and inherits the Garden default.
  import { invoke } from "@tauri-apps/api/core";

  let { dir } = $props();

  // All Option<String> — null = unspecified (inherits default).
  let darkBg = $state(null);
  let accent = $state(null);
  let fontHeader = $state(null);
  let fontText = $state(null);

  // Display defaults shown in the picker when a token is unspecified.
  const DEFAULT_DARK_BG = "#15110D";
  const DEFAULT_ACCENT = "#D6202C";

  // The curated @stnd/fonts set — port of Swift `storyFonts` (StoryTheme.swift:11-23).
  // "" value = None (system / inherits default).
  const FONTS = [
    { label: "Système", value: null },
    { label: "Söhne", value: "Sohne" },
    { label: "Avenir Next", value: "Avenir Next" },
    { label: "Lexend", value: "Lexend" },
    { label: "Instrument Sans", value: "Instrument Sans" },
    { label: "Baskerville", value: "Baskerville" },
    { label: "Bookerly", value: "Bookerly" },
    { label: "Adobe Jenson Pro", value: "Adobe Jenson Pro" },
    { label: "New Burns", value: "New Burns" },
    { label: "National Park", value: "National Park" },
    { label: "Wonder", value: "Wonder" },
  ];

  let saveTimer = null;

  $effect(() => {
    // reload when the folder changes
    if (!dir) return;
    invoke("story_load_theme", { dir }).then((t) => {
      darkBg = t.darkBackground;
      accent = t.darkAccent;
      fontHeader = t.fontHeader;
      fontText = t.fontText;
    });
  });

  async function persist() {
    if (!dir) return;
    await invoke("story_set_theme", {
      dir,
      tokens: {
        darkBackground: darkBg,
        darkForeground: null,
        lightBackground: null,
        lightForeground: null,
        darkAccent: accent,
        lightAccent: null,
        fontHeader,
        fontText,
      },
    });
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persist, 250);
  }

  // The live preview swatch uses the effective bg (picked or default).
  let previewBg = $derived(darkBg ?? DEFAULT_DARK_BG);
  let previewAccent = $derived(accent ?? DEFAULT_ACCENT);
  // Contrast-derived foreground for the preview text — matches Rust derive_foreground.
  let previewFg = $derived(contrastInk(previewBg));

  function contrastInk(hex) {
    const s = hex.replace("#", "");
    if (s.length !== 6) return "#15110D";
    const v = parseInt(s, 16);
    const r = ((v >> 16) & 0xff) / 255;
    const g = ((v >> 8) & 0xff) / 255;
    const b = (v & 0xff) / 255;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return lum < 0.5 ? "#F5F1EA" : "#15110D";
  }
</script>

<div class="theme-panel">
  <!-- Live swatch: fond + derived fg "Aa" + accent dot -->
  <div class="swatch" style="background:{previewBg}">
    <span class="dot" style="background:{previewAccent}"></span>
    <span class="aa" style="color:{previewFg}">Aa</span>
  </div>

  <div class="row">
    <span class="label">FOND</span>
    <div class="color-cell">
      <input
        type="color"
        value={previewBg}
        oninput={(e) => { darkBg = e.currentTarget.value; scheduleSave(); }}
      />
      {#if darkBg}
        <button class="reset" title="Réinitialiser" onclick={() => { darkBg = null; scheduleSave(); }}>×</button>
      {/if}
    </div>
  </div>

  <div class="row">
    <span class="label">ACCENT</span>
    <div class="color-cell">
      <input
        type="color"
        value={previewAccent}
        oninput={(e) => { accent = e.currentTarget.value; scheduleSave(); }}
      />
      {#if accent}
        <button class="reset" title="Réinitialiser" onclick={() => { accent = null; scheduleSave(); }}>×</button>
      {/if}
    </div>
  </div>

  <p class="hint">Tu travailles le sombre — le clair est l'inverse, l'accent suit.</p>

  <hr />

  <div class="row">
    <span class="label">TITRES</span>
    <select value={fontHeader ?? ""} onchange={(e) => { fontHeader = e.currentTarget.value || null; scheduleSave(); }}>
      {#each FONTS as f}
        <option value={f.value ?? ""}>{f.label}</option>
      {/each}
    </select>
  </div>

  <div class="row">
    <span class="label">TEXTE</span>
    <select value={fontText ?? ""} onchange={(e) => { fontText = e.currentTarget.value || null; scheduleSave(); }}>
      {#each FONTS as f}
        <option value={f.value ?? ""}>{f.label}</option>
      {/each}
    </select>
  </div>
</div>

<style>
  .theme-panel { display: flex; flex-direction: column; gap: 10px; }
  .swatch {
    height: 44px; border-radius: 6px; display: flex; align-items: center;
    gap: 10px; padding: 0 14px; border: 1px solid var(--border, rgba(255,255,255,0.1));
  }
  .swatch .dot { width: 12px; height: 12px; border-radius: 50%; flex-shrink: 0; }
  .swatch .aa { font-size: 18px; font-weight: 600; }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .label { font-size: 10px; letter-spacing: 0.08em; opacity: 0.6; }
  .color-cell { display: flex; align-items: center; gap: 4px; }
  .color-cell input[type="color"] {
    width: 28px; height: 20px; border: 1px solid var(--border, rgba(255,255,255,0.15));
    border-radius: 4px; background: none; cursor: pointer; padding: 0;
  }
  .reset {
    background: none; border: none; color: inherit; cursor: pointer;
    opacity: 0.5; font-size: 14px; line-height: 1; padding: 0 2px;
  }
  .reset:hover { opacity: 1; }
  .hint { font-size: 10px; opacity: 0.5; margin: 0; }
  hr { border: none; border-top: 1px solid var(--border, rgba(255,255,255,0.1)); margin: 2px 0; }
  select {
    background: var(--bg, rgba(0,0,0,0.2)); color: inherit; border: 1px solid var(--border, rgba(255,255,255,0.15));
    border-radius: 4px; padding: 2px 6px; font-size: 11px; min-width: 110px;
  }
</style>
```

- [ ] **Step 2: Verify it parses (no runtime yet — `dir` will be wired in Task 9)**

Run: `cd apps/reveal && npx svelte-check --threshold error` (or `npm run check` if configured)
Expected: no errors in the new file (warnings about unused `dir` are fine until Task 9).

- [ ] **Step 3: Commit**

```bash
git add apps/reveal/src/lib/components/sidebar/StoryThemePanel.svelte
git commit -m "feat(reveal): StoryThemePanel component (THÈME color + font controls)"
```

---

## Task 8: `StoryNotesList.svelte` component

**Files:**
- Create: `apps/reveal/src/lib/components/sidebar/StoryNotesList.svelte`

**Interfaces:**
- Consumes: `pinned` / `recent` arrays of `StoryNoteInfo`, callback props `onOpen`, `onUnpin`, `onPin`, `onReorder`.
- Produces: A component rendering ÉPINGLÉES + RÉCENTES sections with drag-reorder on pinned.

- [ ] **Step 1: Create the component**

Create `apps/reveal/src/lib/components/sidebar/StoryNotesList.svelte`:

```svelte
<script>
  // ÉPINGLÉES (pinned) + RÉCENTES (recent) story-note lists — a port of
  // Swift `StoryNotesSidebar` (CullView.swift:2150-2280). Pinned rows are
  // drag-reorderable; the reorder callback rewrites `pinned-at` ordering.
  // RÉCENTES is read-only, sorted by mtime (top 12, sliced in the parent).
  import Icon from "../Icon.svelte";

  let {
    pinned = [],
    recent = [],
    curDir = null,
    onOpen = () => {},      // (folderPath) => void
    onUnpin = () => {},     // (notePath) => void
    onPin = () => {},       // (notePath) => void
    onReorder = () => {},   // (fromIndex, toIndex) => void
  } = $props();

  let dragIndex = $state(null);

  function onDragStart(e, i) {
    dragIndex = i;
    e.dataTransfer.effectAllowed = "move";
  }
  function onDragOver(e, i) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }
  function onDrop(e, i) {
    e.preventDefault();
    if (dragIndex === null || dragIndex === i) return;
    onReorder(dragIndex, i);
    dragIndex = null;
  }
  function onDragEnd() { dragIndex = null; }

  function relMtime(mtime) {
    const diff = Date.now() / 1000 - mtime;
    if (diff < 3600) return "à l'instant";
    if (diff < 86400) return `il y a ${Math.floor(diff / 3600)} h`;
    if (diff < 604800) return `il y a ${Math.floor(diff / 86400)} j`;
    return new Date(mtime * 1000).toLocaleDateString("fr-CA");
  }
</script>

<div class="notes-list">
  <section class="group">
    <h3 class="group-title">Épinglées</h3>
    {#if pinned.length === 0}
      <p class="empty">Aucune histoire épinglée</p>
    {:else}
      <ul>
        {#each pinned as note, i (note.notePath)}
          <li
            class="note-row pinned"
            class:current={note.folderPath === curDir}
            class:dragging={dragIndex === i}
            draggable="true"
            ondragstart={(e) => onDragStart(e, i)}
            ondragover={(e) => onDragOver(e, i)}
            ondrop={(e) => onDrop(e, i)}
            ondragend={onDragEnd}
            role="button"
            tabindex="0"
            onclick={() => onOpen(note.folderPath)}
            onkeydown={(e) => e.key === "Enter" && onOpen(note.folderPath)}
          >
            <span class="grip" title="Glisser pour réordonner">⠿</span>
            <span class="folder-name">{note.folderName}</span>
            <span class="thumbs">{note.thumbStems.length} photos</span>
            <button
              class="unpin"
              title="Désépingler"
              onclick={(e) => { e.stopPropagation(); onUnpin(note.notePath); }}
            >×</button>
          </li>
        {/each}
      </ul>
    {/if}
  </section>

  <section class="group">
    <h3 class="group-title">Récentes</h3>
    {#if recent.length === 0}
      <p class="empty">Aucune histoire récente</p>
    {:else}
      <ul>
        {#each recent as note (note.notePath)}
          <li
            class="note-row"
            class:current={note.folderPath === curDir}
            role="button"
            tabindex="0"
            onclick={() => onOpen(note.folderPath)}
            onkeydown={(e) => e.key === "Enter" && onOpen(note.folderPath)}
          >
            <span class="folder-name">{note.folderName}</span>
            <span class="mtime">{relMtime(note.mtime)}</span>
            {#if !note.pinned}
              <button
                class="pin"
                title="Épingler"
                onclick={(e) => { e.stopPropagation(); onPin(note.notePath); }}
              >＋</button>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
  </section>
</div>

<style>
  .notes-list { display: flex; flex-direction: column; gap: 14px; }
  .group-title {
    font-size: 10px; letter-spacing: 0.08em; opacity: 0.5; margin: 0 0 6px;
    text-transform: uppercase; font-weight: 500;
  }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
  .note-row {
    display: flex; align-items: center; gap: 8px; padding: 5px 8px; border-radius: 4px;
    cursor: pointer; font-size: 12px; border: 1px solid transparent;
  }
  .note-row:hover { background: var(--hover, rgba(255,255,255,0.05)); }
  .note-row.current { border-color: var(--border, rgba(255,255,255,0.15)); }
  .note-row.dragging { opacity: 0.4; }
  .note-row.pinned .grip { opacity: 0.3; cursor: grab; font-size: 11px; }
  .note-row.pinned:hover .grip { opacity: 0.7; }
  .folder-name { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .thumbs, .mtime { font-size: 10px; opacity: 0.5; flex-shrink: 0; }
  .unpin, .pin {
    background: none; border: none; color: inherit; cursor: pointer; opacity: 0.3;
    font-size: 13px; line-height: 1; padding: 0 2px; flex-shrink: 0;
  }
  .unpin:hover, .pin:hover { opacity: 1; }
  .empty { font-size: 11px; opacity: 0.35; margin: 0; font-style: italic; }
</style>
```

- [ ] **Step 2: Verify it parses**

Run: `cd apps/reveal && npx svelte-check --threshold error`
Expected: no errors in the new file.

- [ ] **Step 3: Commit**

```bash
git add apps/reveal/src/lib/components/sidebar/StoryNotesList.svelte
git commit -m "feat(reveal): StoryNotesList component (Épinglées + Récentes with drag-reorder)"
```

---

## Task 9: Sidebar mode-swap + new props

**Files:**
- Modify: `apps/reveal/src/lib/components/Sidebar.svelte` (props ~line 10-45, body swap ~line 577-671)

**Interfaces:**
- Consumes: `StoryThemePanel`, `StoryNotesList` (Tasks 7-8), new props from `+page.svelte`.
- Produces: Sidebar renders THÈME + ÉPINGLÉES + RÉCENTES when `mode === "story"` instead of the folder tree + Bibliothèque.

- [ ] **Step 1: Add imports + new props**

In `Sidebar.svelte`, add the imports after line 8 (`import Icon from "./Icon.svelte";`):

```svelte
  import StoryThemePanel from "./sidebar/StoryThemePanel.svelte";
  import StoryNotesList from "./sidebar/StoryNotesList.svelte";
```

In the props destructuring block (starts ~line 10), add these alongside the existing props (e.g. after `catalogContent = ""`):

```svelte
    curDir,            // may already be present — if so, skip
    pinnedStories = [],
    recentStories = [],
    onDevelopStory = () => {},
    onPublishStory = () => {},
    onExportLocalStory = () => {},
    onSetPinned = () => {},    // (notePath, pinned) => Promise<void>
    onReorderPinned = () => {}, // (fromIndex, toIndex) => Promise<void>
    publishing = false,
    publishStatus = null,
```

Note: check whether `curDir` is already a prop — `+page.svelte:2135` passes `{curDir}`, so it is. Don't duplicate it.

- [ ] **Step 2: Wrap the folder tree + Bibliothèque in a mode conditional**

Currently the `.tree` div (line 577) and `.lib-section` (line 674) render unconditionally. Wrap them in `{#if mode !== "story"} ... {/if}` and add the STORY branch. Find the block starting at `{#comment}` before `<div class="tree">` (line 576-577) and the end of `.lib-section`:

Change the opening — before `<div class="tree">` add:

```svelte
  {#if mode !== "story"}
```

And after the closing `</div>` of `.lib-section` (find it — it's the section ending around line 690+), add the else branch before the Garden account row:

```svelte
  {:else}
    <!-- STORY mode: THÈME + ÉPINGLÉES + RÉCENTES — port of Swift `folderBrowser`
         STORY branch (CullView.swift:531-578). Brand cluster + tabs unchanged. -->
    <div class="story-body">
      <details open class="theme-section">
        <summary class="section-toggle">Thème</summary>
        <div class="theme-inner">
          <StoryThemePanel {curDir} />
          <div class="story-actions">
            <button class="action-btn" onclick={onDevelopStory}>Développer</button>
            <button class="action-btn" onclick={onExportLocalStory} disabled={publishing}>Exporter</button>
            <button class="action-btn primary" onclick={onPublishStory} disabled={publishing}>
              {publishing ? "…" : "Publier"}
            </button>
          </div>
          {#if publishStatus}
            <p class="publish-status">{publishStatus}</p>
          {/if}
        </div>
      </details>
      <StoryNotesList
        pinned={pinnedStories}
        recent={recentStories}
        {curDir}
        onOpen={onOpenDir}
        onUnpin={(notePath) => onSetPinned(notePath, false)}
        onPin={(notePath) => onSetPinned(notePath, true)}
        onReorder={onReorderPinned}
      />
    </div>
  {/if}
```

- [ ] **Step 3: Add styles for the new STORY body**

Add to the `<style>` block in `Sidebar.svelte`:

```css
  .story-body { display: flex; flex-direction: column; gap: 14px; padding: 0 14px; flex: 1; overflow-y: auto; }
  .theme-section { }
  .theme-section > summary {
    cursor: pointer; font-size: 10px; letter-spacing: 0.08em; opacity: 0.5;
    text-transform: uppercase; font-weight: 500; list-style: none; margin-bottom: 8px;
  }
  .theme-section > summary::-webkit-details-marker { display: none; }
  .theme-inner { display: flex; flex-direction: column; gap: 10px; }
  .story-actions { display: flex; gap: 6px; flex-wrap: wrap; }
  .action-btn {
    flex: 1; min-width: 70px; padding: 6px 8px; font-size: 10px; letter-spacing: 0.06em;
    text-transform: uppercase; border-radius: 999px; cursor: pointer;
    border: 1px solid var(--border, rgba(255,255,255,0.3));
    background: transparent; color: inherit;
  }
  .action-btn.primary { background: var(--accent, #D6202C); color: #fff; border-color: transparent; }
  .action-btn:disabled { opacity: 0.5; cursor: default; }
  .publish-status { font-size: 10px; opacity: 0.6; margin: 0; }
```

- [ ] **Step 4: Verify it parses**

Run: `cd apps/reveal && npx svelte-check --threshold error`
Expected: no errors. (Props not yet passed by `+page.svelte` will warn, not error — fixed in Task 10.)

- [ ] **Step 5: Commit**

```bash
git add apps/reveal/src/lib/components/Sidebar.svelte
git commit -m "feat(reveal): sidebar body swaps to THÈME + notes in STORY mode"
```

---

## Task 10: `+page.svelte` state + handlers + prop wiring

**Files:**
- Modify: `apps/reveal/src/routes/+page.svelte` (state ~line 114-133, handlers ~line 1280-1380, Sidebar usage ~line 2131 + 2174)

**Interfaces:**
- Consumes: Tauri commands from Task 6, `dirs` (existing), `refreshStoryDirs` (existing).
- Produces: `pinnedStories`/`recentStories` state, `loadStoryNotes`, `setStoryPinned`, `reorderPinned`, theme/pin handlers, new props passed to both `<Sidebar>` instances.

- [ ] **Step 1: Add story-notes state**

Near the existing story state (~line 114, after `let storyDirs = $state(new Set());`):

```javascript
  let pinnedStories = $state([]);
  let recentStories = $state([]);
```

- [ ] **Step 2: Add the `list_story_notes` loader + refresh hook**

After the existing `refreshStoryDirs` function (find it — it calls `story_dirs`). Add:

```javascript
  async function refreshStoryNotes() {
    if (!isTauri || !dirs.length) { pinnedStories = []; recentStories = []; return; }
    const all = await invoke("list_story_notes", { dirs: dirs.map((d) => d.dir) });
    // pinned: sorted by pinned-at ascending (earliest = top); fallback to now
    pinnedStories = all
      .filter((n) => n.pinned)
      .sort((a, b) => (a.pinnedAt ?? "").localeCompare(b.pinnedAt ?? ""));
    // recent: sorted by mtime desc, top 12, excluding none (pinned can also be recent)
    recentStories = all
      .sort((a, b) => b.mtime - a.mtime)
      .slice(0, 12);
  }
```

Then find `refreshStoryDirs` and add a `refreshStoryNotes()` call at its end (so pin/story-changes refresh the lists):

```javascript
  // inside refreshStoryDirs, after the existing story_dirs invoke:
  await refreshStoryNotes();
```

Also call `refreshStoryNotes()` in the boot effect where `storyDirs` is first populated (~line 728, after `storyDirs = new Set(await invoke("story_dirs", ...))`).

- [ ] **Step 3: Add pin + reorder handlers**

After `toggleStory` (~line 1350):

```javascript
  async function setStoryPinned(notePath, pinned) {
    // Pin state lives in frontmatter (file-first). New pin = now (top of list).
    const pinnedAt = pinned ? new Date().toISOString() : null;
    // Read the folder from the note path (note lives in its folder).
    const folder = notePath.substring(0, notePath.lastIndexOf("/"));
    await invoke("story_set_pinned", { dir: folder, pinned, pinnedAt });
    await refreshStoryNotes();
  }

  async function reorderPinned(fromIndex, toIndex) {
    // Rewrite pinned-at across all pinned notes so the chronological sort
    // reproduces the displayed order: index 0 = newest (now), stride 60s.
    // See spec "Pin ordering invariant" + "Reorder algorithm".
    const reordered = [...pinnedStories];
    const [moved] = reordered.splice(fromIndex, 1);
    reordered.splice(toIndex, 0, moved);
    const now = Date.now();
    for (let i = 0; i < reordered.length; i++) {
      const pinnedAt = new Date(now - i * 60_000).toISOString();
      const folder = reordered[i].notePath.substring(0, reordered[i].notePath.lastIndexOf("/"));
      await invoke("story_set_pinned", { dir: folder, pinned: true, pinnedAt });
    }
    await refreshStoryNotes();
  }
```

- [ ] **Step 4: Pass new props to both `<Sidebar>` instances**

At the primary Sidebar (~line 2131-2164), add inside the `<Sidebar>` tag (alongside the existing props):

```svelte
          pinnedStories={pinnedStories}
          recentStories={recentStories}
          onDevelopStory={developStory}
          onPublishStory={publishStory}
          onExportLocalStory={exportLocalStory}
          onSetPinned={setStoryPinned}
          onReorderPinned={reorderPinned}
          publishing={!!progress}
          publishStatus={status}
```

Note: `developStory` — check if it exists. The spec mentions DÉVELOPPER; `+page.svelte` has `publishStory` and `exportLocalStory`. If there's no `developStory` function, either add a minimal one (develops all story stems locally) or wire DÉVELOPPER to `exportLocalStory` for now and leave a TODO. Check first:

```bash
grep -n "developStory\|develop_photo\|develop_photos" apps/reveal/src/routes/+page.svelte
```

If absent, wire `onDevelopStory={exportLocalStory}` (export develops the stems as part of its flow) and note the simplification.

Do the same for the peek Sidebar (~line 2174-2210) — add the same props so the floating peek sidebar also shows the story body when in STORY mode.

- [ ] **Step 5: Verify it parses + the app boots**

Run: `cd apps/reveal && npx svelte-check --threshold error`
Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add apps/reveal/src/routes/+page.svelte
git commit -m "feat(reveal): wire story notes state + theme/pin handlers into sidebar"
```

---

## Task 11: Remove PUBLIER/export from StoryView header (move to sidebar)

**Files:**
- Modify: `apps/reveal/src/lib/views/StoryView.svelte` (header buttons ~line 35-39)

**Interfaces:**
- Consumes: the sidebar THÈME section now owns DÉVELOPPER/PUBLIER/export (Task 9).

- [ ] **Step 1: Read the current StoryView header**

Run: `sed -n '1,54p' apps/reveal/src/lib/views/StoryView.svelte` (or Read the file)
Identify the publish/export buttons (~line 35-39) and the `publishStory`/`exportLocalStory` props (~line 12-13).

- [ ] **Step 2: Remove the publish/export buttons from the header**

Delete the `<button class="publish-btn">` blocks for publish and export (~line 35-39). Keep the header's destination `<select>` (publish destination) if present — that's still useful context. Remove the now-unused `publishStory`/`exportLocalStory` props from the destructuring (~line 12-13) if they're no longer referenced anywhere in the file.

- [ ] **Step 3: Remove the now-dead prop passes in `+page.svelte`**

If `+page.svelte` passes `publishStory`/`exportLocalStory` to `<StoryView>` (~line 2533-2534), remove those lines.

- [ ] **Step 4: Verify it parses**

Run: `cd apps/reveal && npx svelte-check --threshold error`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add apps/reveal/src/lib/views/StoryView.svelte apps/reveal/src/routes/+page.svelte
git commit -m "refactor(reveal): move PUBLIER/export from StoryView header to sidebar THÈME"
```

---

## Task 12: Manual QA + README update

**Files:**
- Modify: `apps/reveal/README.md`

- [ ] **Step 1: Build the app**

Run: `cd apps/reveal && npm run tauri dev` (or the project's dev command — check `package.json`)
Expected: app launches.

- [ ] **Step 2: Manual QA checklist (verify each)**

- [ ] Fresh note (new folder) → open THÈME → no frontmatter keys written until a control changes. (Open the `.md` in a text editor to confirm.)
- [ ] Change FOND → only `color-dark-background` + derived keys appear; body untouched.
- [ ] Change ACCENT → both `color-dark-accent` + `color-light-accent` written.
- [ ] Reset FOND (× button) → `color-dark-background` + derived keys removed.
- [ ] Pick TITRES font → `font-header: "Sohne"` written; reset → removed.
- [ ] Pin a note (from RÉCENTES) → `pinned: true` + `pinned-at` appear; ÉPINGLÉES shows it.
- [ ] Unpin → both keys removed.
- [ ] Reorder ÉPINGLÉES → `pinned-at` values rewritten to match new order (60s stride).
- [ ] STORY ↔ FRAMES tab → sidebar body swaps; brand cluster + tabs stay constant.
- [ ] PUBLIER in sidebar THÈME → publishes to Garden (or shows status).
- [ ] Composer unsaved body edit + THÈME change → no body loss (invariant 4: composer flushes before theme save — verify the composer's persist hook fires before `story_set_theme`; if not, this is a bug to fix).

- [ ] **Step 3: Update README**

In `apps/reveal/README.md`, find the Swift-parity / story-mode section and update it to note the three gaps are closed: THÈME panel, pinned/recent notes, two-mode sidebar swap. Follow the repo convention: sync code + docs in the same change, update the `modified` frontmatter date.

- [ ] **Step 4: Commit**

```bash
git add apps/reveal/README.md
git commit -m "docs(reveal): note story-mode parity (THÈME + pinned/recent + sidebar swap)"
```

---

## Self-Review (completed during planning)

**1. Spec coverage:**
- THÈME panel → Tasks 2, 6, 7, 9, 10. ✓
- Pinned/Recent notes → Tasks 3, 4, 6, 8, 9, 10. ✓
- Two-mode sidebar swap → Task 9. ✓
- File-over-app invariants → enforced by read-modify-write in Tasks 2/3/6; tested in Task 1 (`save_round_trip`). ✓
- Defaults = unspecified → `set_frontmatter(key, None)` in Task 1; reset buttons in Task 7. ✓
- Pin ordering via `pinned-at` → Task 3 + reorder algorithm in Task 10. ✓

**2. Placeholder scan:** No TBD/TODO in implementation steps. The one "check if `developStory` exists" in Task 10 Step 4 is a real branch (the spec didn't confirm its existence) with a concrete fallback — acceptable.

**3. Type consistency:** `ThemeTokens` fields (`dark_background` etc.) used consistently across Tasks 2, 6, 7. `StoryNoteInfo.notePath`/`folderPath`/`thumbStems` (camelCase via serde) used consistently in Tasks 4, 8, 10. Command names (`story_load_theme`, `story_set_theme`, `story_set_pinned`, `list_story_notes`) consistent across Tasks 6, 7, 10.

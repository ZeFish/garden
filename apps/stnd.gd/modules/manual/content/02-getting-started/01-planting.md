---
title: "Creating Your First Note"
---

# Creating Your First Note

Standard Garden makes publishing beautiful content as simple as pasting text.

## Anonymous Notes (No Account)

The fastest way to share:

1. Visit [standard.garden](/)
2. You'll see a large textarea (like Pastebin)
3. Paste or type your content
4. Click **"Make it Beautiful"**
5. Your URL is automatically copied to clipboard
6. Share it anywhere

**Note:** Anonymous notes expire after 7 days. Create an account to keep them forever.

## Creating an Account

Want to keep your notes permanently?

1. Open the Command Palette (`::login` or click the hamburger menu)
2. Enter your email
3. Check your email for a 6-digit code
4. Enter the code
5. Choose a username

Now your notes live at `standard.garden/username/note-title`

## Writing in Markdown

Standard Garden uses Markdown for formatting:

```markdown
# Heading 1

## Heading 2

**Bold text**
_Italic text_

- List item
- Another item

[Link text](https://example.com)

![Image alt text](image-url.jpg)
```

## The Four Themes

You can specify which theme to use via frontmatter:

```markdown
---
theme: technical
---

# Your Content
```

Available themes:

- `garden` - Default, balanced design
- `technical` - Monospace, grid-based (like this page)
- `humanist` - Warm, serif typography
- `editorial` - Newspaper-style, authoritative

**Learn more:** See the complete [Frontmatter Schema Reference](/docs/frontmatter-schema) for all available options.

## What's Next?

- Learn about [Command Protocols](/manual/03-protocols/01-commands)
- Explore [The Obsidian Folio](/manual/02-getting-started/02-obsidian)
- Read the [API Documentation](/manual/04-api-reference/01-api)
- View the [Frontmatter Schema Reference](/docs/frontmatter-schema)

# Export Commands - Quick Reference

## How to Export Your Content

### Step 1: Open the Command Palette
Type `::` anywhere on the site to open the Gate (command palette)

### Step 2: Choose Your Export Type

#### Option A: Simple Markdown Export
**Command**: `::export`

- Downloads current note as `.md` file
- Text only, no attachments
- Quick and simple

#### Option B: Note with Attachments
**Command**: `::export-with-attachments`

- Downloads current note as `.zip` file
- Includes all attached images and files
- Structure:
  ```
  my-note.zip
  ├── my-note.md
  └── attachments/
      ├── image1.jpg
      └── image2.png
  ```

#### Option C: Export Entire Garden
**Command**: `::export-my-garden`

- Downloads ALL your notes as `.zip` file
- **Requires login** (cannot export anonymous notes)
- Includes all attachments from all notes
- Smart structure:
  - Notes with attachments → get their own folder
  - Notes without attachments → placed in root
- Example:
  ```
  username-export-2025-12-28.zip
  ├── recipe-collection/
  │   ├── recipe-collection.md
  │   └── attachments/
  │       ├── final-dish.jpg
  │       └── ingredients.jpg
  ├── car-repair-notes/
  │   ├── car-repair-notes.md
  │   └── attachments/
  │       └── diagram.svg
  ├── poetry.md
  └── thoughts.md
  ```

### Step 3: Wait for Progress Indicators

You'll see toast notifications:
1. "Preparing export..."
2. "Exporting N notes..." (for garden export)
3. "Generating ZIP file..."
4. "Exported successfully!"

### Step 4: Find Your Download

The file downloads automatically to your browser's download folder:
- Single note: `note-title.zip` or `note-title.md`
- Garden: `username-export-2025-12-28.zip`

## Use Cases

### When to use `::export` (Markdown)
- Quick backup of a text note
- Copy note to another app
- Share plain text with someone

### When to use `::export-with-attachments` (ZIP)
- Note has images or files you need
- Sharing complete content package
- Backing up visual content

### When to use `::export-my-garden` (Full Garden)
- Complete backup of all your work
- Moving to another platform
- Archiving before deleting account
- Peace of mind backup

## Tips

1. **Garden export works only for logged-in users**
   - Anonymous notes expire in 7 days
   - Create a free account to export all notes

2. **Large gardens may take a few seconds**
   - Progress indicators keep you informed
   - Browser stays responsive during export

3. **Filenames are sanitized automatically**
   - Special characters replaced with dashes
   - Lowercase for consistency
   - Cross-platform compatible

4. **Your data, your ownership**
   - No vendor lock-in
   - Standard markdown format
   - Easy to import elsewhere

## Troubleshooting

**"No note to export"**
→ Make sure you're viewing a note, not a system page

**"Please log in to export your garden"**
→ Garden export requires authentication (free account)

**"Failed to export"**
→ Check your internet connection or try again

**Export takes long time**
→ Large gardens with many attachments take longer, be patient

## Philosophy

> "A well-made tool lets you take your content with you. No vendor lock-in. Your thoughts, your files, your ownership."

Standard Garden respects your ownership of your content. Export anytime, no restrictions.

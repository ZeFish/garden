const obsidian = require('obsidian');

module.exports = class FormatNotePlugin extends obsidian.Plugin {
    async onload() {
        // Add a ribbon icon
        this.addRibbonIcon('document', 'Format Note', () => {
            this.formatActiveNote();
        });

        // Add a command to the command palette
        this.addCommand({
            id: 'format-note',
            name: 'Format active note',
            callback: () => {
                this.formatActiveNote();
            }
        });
    }

    async formatActiveNote() {
        const activeLeaf = this.app.workspace.activeLeaf;
        if (!activeLeaf) {
            new obsidian.Notice('No active note found.');
            return;
        }

        const editor = activeLeaf.view.editor;
        if (!editor) {
            new obsidian.Notice('No editor found for the active note.');
            return;
        }

        const originalContent = editor.getValue();
        const { frontmatter, body } = this.separateFrontmatterAndBody(originalContent);

        const formattedBody = this.formatBody(body);

        const newContent = frontmatter + formattedBody;

        editor.setValue(newContent);

        // Calculate the line number after the frontmatter
        const frontmatterLines = frontmatter.split('\n').length;
        // Place the cursor on the line immediately following the frontmatter
        editor.setCursor(frontmatterLines, 0);

        new obsidian.Notice('Note formatted successfully!');
    }

    separateFrontmatterAndBody(content) {
        const frontmatterRegex = /^---\n([\s\S]*?)\n---\n/; // Regex to capture YAML frontmatter
        const match = content.match(frontmatterRegex);

        if (match) {
            const frontmatter = match[0];
            const body = content.substring(match[0].length);
            return { frontmatter, body };
        } else {
            return { frontmatter: '', body: content };
        }
    }

    formatBody(body) {
        // Keep only the frontmatter, so the body becomes empty.
        return '';
    }

    onunload() {
        console.log('Unloading Format Note plugin');
    }
}

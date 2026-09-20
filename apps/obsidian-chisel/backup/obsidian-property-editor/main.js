const { Plugin, Notice, FuzzySuggestModal } = require('obsidian');

class PropertySuggestModal extends FuzzySuggestModal {
    constructor(app, properties, onChoose) {
        super(app);
        this.properties = properties;
        this.onChoose = onChoose;
    }

    getItems() {
        return this.properties;
    }

    getItemText(item) {
        return item;
    }

    onChooseItem(item, evt) {
        this.onChoose(item);
    }
}

class PropertyUnassignerPlugin extends Plugin {
    async onload() {
        this.addCommand({
            id: 'unassign-property',
            name: 'Unassign property from notes',
            callback: () => this.unassignProperty(),
        });
    }

    async unassignProperty() {
        const files = this.app.vault.getMarkdownFiles();
        const properties = new Set();

        for (const file of files) {
            const cache = this.app.metadataCache.getFileCache(file);
            if (cache.frontmatter) {
                for (const key in cache.frontmatter) {
                    // Ignore position property
                    if (key !== 'position') {
                        properties.add(key);
                    }
                }
            }
        }

        const propertyArray = Array.from(properties);

        if (propertyArray.length === 0) {
            new Notice('No properties found in the vault.');
            return;
        }

        const modal = new PropertySuggestModal(this.app, propertyArray, async (propertyToDelete) => {
            if (!propertyToDelete) {
                new Notice('No property selected.');
                return;
            }

            let modifiedCount = 0;
            for (const file of files) {
                await this.app.vault.process(file, (data) => {
                    const frontmatterRegex = /^---\n(.*?)\n---\n/s;
                    const match = data.match(frontmatterRegex);

                    if (match) {
                        const frontmatterText = match[1];
                        const newFrontmatterText = frontmatterText
                            .split('\n')
                            .filter(line => !line.startsWith(propertyToDelete + ':'))
                            .join('\n');

                        if (frontmatterText !== newFrontmatterText) {
                            modifiedCount++;
                            return data.replace(frontmatterRegex, `---\n${newFrontmatterText}\n---`);
                        }
                    }
                    return data;
                });
            }
            new Notice(`Unassigned "${propertyToDelete}" from ${modifiedCount} notes.`);
        });
        modal.open();
    }
}

module.exports = PropertyUnassignerPlugin;


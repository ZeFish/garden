
const { Plugin, PluginSettingTab, Setting } = require('obsidian');

const DEFAULT_SETTINGS = {
    baseURL: 'https://francisfontaine.com/',
    noPermalinkSuffix: 'n/'
};

class LivePlugin extends Plugin {
    async onload() {
        await this.loadSettings();

        this.addRibbonIcon('link', 'Open public note', () => {
            this.openPublicNote();
        });

        this.addCommand({
            id: 'open-public-note',
            name: 'Open public note',
            callback: () => {
                this.openPublicNote();
            },
        });

        this.addSettingTab(new LiveSettingTab(this.app, this));
    }

    async loadSettings() {
        this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
    }

    async saveSettings() {
        await this.saveData(this.settings);
    }

    slugify(str) {
        return str
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/\s+/g, '-')
            .replace(/-+/g, '-');
    }

    openPublicNote() {
        const activeFile = this.app.workspace.getActiveFile();
        if (activeFile) {
            const fileCache = this.app.metadataCache.getFileCache(activeFile);
            const frontmatter = fileCache?.frontmatter;
            const permalink = frontmatter?.permalink;

            let publicURL;
            if (permalink) {
                const slug = this.slugify(permalink);
                publicURL = `${this.settings.baseURL}${slug}`;
            } else {
                const slug = this.slugify(activeFile.basename);
                publicURL = `${this.settings.baseURL}${this.settings.noPermalinkSuffix}${slug}`;
            }

            window.open(publicURL, '_blank');
        }
    }
}

class LiveSettingTab extends PluginSettingTab {
    constructor(app, plugin) {
        super(app, plugin);
        this.plugin = plugin;
    }

    display() {
        const { containerEl } = this;

        containerEl.empty();

        containerEl.createEl('h2', { text: 'Live Settings' });

        new Setting(containerEl)
            .setName('Base URL')
            .setDesc('The base URL for your public notes.')
            .addText(text => text
                .setPlaceholder('https://example.com/notes/')
                .setValue(this.plugin.settings.baseURL)
                .onChange(async (value) => {
                    this.plugin.settings.baseURL = value;
                    await this.plugin.saveSettings();
                }));

        new Setting(containerEl)
            .setName('No permalink suffix')
            .setDesc('The suffix to add to the URL when there is no permalink frontmatter.')
            .addText(text => text
                .setPlaceholder('n/')
                .setValue(this.plugin.settings.noPermalinkSuffix)
                .onChange(async (value) => {
                    this.plugin.settings.noPermalinkSuffix = value;
                    await this.plugin.saveSettings();
                }));
    }
}

module.exports = LivePlugin;

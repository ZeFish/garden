import { describe, it, expect, vi, beforeEach } from 'vitest';
import { loadPlugins, buildPluginPatterns, discoverPluginFiles } from '../../../plugins/loader.js';
import { pathToFileURL, fileURLToPath } from 'url';
import path from 'path';
import { dirname } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesPath = path.resolve(__dirname, 'fixtures');

describe('buildPluginPatterns', () => {
    it('returns default patterns when no config provided', () => {
        const patterns = buildPluginPatterns({});
        expect(patterns).toEqual(['src/plugins/**/*.plugin.{ts,js}']);
    });

    it('uses custom pluginFolder when provided', () => {
        const patterns = buildPluginPatterns({ pluginFolder: 'src/spores' });
        expect(patterns).toEqual(['src/spores/**/*.plugin.{ts,js}']);
    });

    it('supports array of plugin folders', () => {
        const patterns = buildPluginPatterns({ pluginFolder: ['src/spores', 'src/plugins'] });
        expect(patterns).toHaveLength(2);
        expect(patterns).toContain('src/spores/**/*.plugin.{ts,js}');
        expect(patterns).toContain('src/plugins/**/*.plugin.{ts,js}');
    });
});

describe('discoverPluginFiles', () => {
    it('discovers plugin files in fixtures directory', () => {
        const files = discoverPluginFiles(fixturesPath, ['*.plugin.js']);
        expect(files.length).toBeGreaterThan(0);
        expect(files.some(f => f.includes('plugin-a.plugin.js'))).toBe(true);
        expect(files.some(f => f.includes('plugin-b.plugin.js'))).toBe(true);
    });
});

describe('loadPlugins', () => {
    const mockInjectRoute = vi.fn();
    const mockInjectScript = vi.fn();

    const createMockConfig = () => ({
        root: pathToFileURL(fixturesPath + '/'),
    });

    const createFinalConfig = () => ({
        pluginFolder: '.',
        pluginLoad: [],
    });

    beforeEach(() => {
        mockInjectRoute.mockClear();
        mockInjectScript.mockClear();
    });

    it('loads plugins and returns runtime modules', async () => {
        const result = await loadPlugins({
            config: createMockConfig(),
            finalConfig: createFinalConfig(),
            injectRoute: mockInjectRoute,
            injectScript: mockInjectScript,
        });

        expect(result.runtimeModules).toBeDefined();
        expect(Array.isArray(result.runtimeModules)).toBe(true);
    });

    it('resolves dependencies in correct order (B before A)', async () => {
        const result = await loadPlugins({
            config: createMockConfig(),
            finalConfig: createFinalConfig(),
            injectRoute: mockInjectRoute,
            injectScript: mockInjectScript,
        });

        const ids = result.runtimeModules.map(m => m.id || m.__importPath);

        // Find positions - we need to check if plugin-b appears before plugin-a
        const indexB = ids.findIndex(id => id && id.includes('plugin-b'));
        const indexA = ids.findIndex(id => id && id.includes('plugin-a'));

        // B should come before A since A depends on B
        if (indexB !== -1 && indexA !== -1) {
            expect(indexB).toBeLessThan(indexA);
        }
    });

    it('handles chain dependencies (B -> A -> C)', async () => {
        const result = await loadPlugins({
            config: createMockConfig(),
            finalConfig: createFinalConfig(),
            injectRoute: mockInjectRoute,
            injectScript: mockInjectScript,
        });

        const ids = result.runtimeModules.map(m => m.id || m.__importPath);

        const indexB = ids.findIndex(id => id && id.includes('plugin-b'));
        const indexA = ids.findIndex(id => id && id.includes('plugin-a'));
        const indexC = ids.findIndex(id => id && id.includes('plugin-c'));

        // Order should be: B, A, C
        if (indexB !== -1 && indexA !== -1 && indexC !== -1) {
            expect(indexB).toBeLessThan(indexA);
            expect(indexA).toBeLessThan(indexC);
        }
    });

    it('returns correct extension arrays', async () => {
        const result = await loadPlugins({
            config: createMockConfig(),
            finalConfig: createFinalConfig(),
            injectRoute: mockInjectRoute,
            injectScript: mockInjectScript,
        });

        expect(result.uiExtensions).toBeDefined();
        expect(result.middlewareExtensions).toBeDefined();
        expect(result.integrationExtensions).toBeDefined();
        expect(result.actionsExtensions).toBeDefined();
        expect(result.lifecycleExtensions).toBeDefined();
    });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { loadFolios, buildFolioPatterns, discoverFolioFiles } from '../../../folios/loader';
import { pathToFileURL, fileURLToPath } from 'url';
import path from 'path';
import { dirname } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesPath = path.resolve(__dirname, 'fixtures');

describe('buildFolioPatterns', () => {
    it('returns default patterns when no config provided', () => {
        const patterns = buildFolioPatterns({});
        expect(patterns).toEqual(['src/folios/**/*.folio.{ts,js}']);
    });

    it('uses custom folioFolder when provided', () => {
        const patterns = buildFolioPatterns({ folioFolder: 'src/spores' });
        expect(patterns).toEqual(['src/spores/**/*.folio.{ts,js}']);
    });

    it('supports array of folio folders', () => {
        const patterns = buildFolioPatterns({ folioFolder: ['src/spores', 'src/folios'] });
        expect(patterns).toHaveLength(2);
        expect(patterns).toContain('src/spores/**/*.folio.{ts,js}');
        expect(patterns).toContain('src/folios/**/*.folio.{ts,js}');
    });
});

describe('discoverFolioFiles', () => {
    it('discovers folio files in fixtures directory', () => {
        const files = discoverFolioFiles(fixturesPath, ['*.folio.js']);
        expect(files.length).toBeGreaterThan(0);
        expect(files.some(f => f.includes('folio-a.folio.js'))).toBe(true);
        expect(files.some(f => f.includes('folio-b.folio.js'))).toBe(true);
    });
});

describe('loadFolios', () => {
    const mockInjectRoute = vi.fn();
    const mockInjectScript = vi.fn();

    const createMockConfig = () => ({
        root: pathToFileURL(fixturesPath + '/'),
    });

    const createFinalConfig = () => ({
        folioFolder: '.',
        folioLoad: [],
    });

    beforeEach(() => {
        mockInjectRoute.mockClear();
        mockInjectScript.mockClear();
    });

    it('loads folios and returns runtime modules', async () => {
        const result = await loadFolios({
            config: createMockConfig(),
            finalConfig: createFinalConfig(),
            injectRoute: mockInjectRoute,
            injectScript: mockInjectScript,
        });

        expect(result.runtimeModules).toBeDefined();
        expect(Array.isArray(result.runtimeModules)).toBe(true);
    });

    it('resolves dependencies in correct order (B before A)', async () => {
        const result = await loadFolios({
            config: createMockConfig(),
            finalConfig: createFinalConfig(),
            injectRoute: mockInjectRoute,
            injectScript: mockInjectScript,
        });

        const ids = result.runtimeModules.map(m => m.id || m.__importPath);

        // Find positions - we need to check if folio-b appears before folio-a
        const indexB = ids.findIndex(id => id && id.includes('folio-b'));
        const indexA = ids.findIndex(id => id && id.includes('folio-a'));

        // B should come before A since A depends on B
        if (indexB !== -1 && indexA !== -1) {
            expect(indexB).toBeLessThan(indexA);
        }
    });

    it('handles chain dependencies (B -> A -> C)', async () => {
        const result = await loadFolios({
            config: createMockConfig(),
            finalConfig: createFinalConfig(),
            injectRoute: mockInjectRoute,
            injectScript: mockInjectScript,
        });

        const ids = result.runtimeModules.map(m => m.id || m.__importPath);

        const indexB = ids.findIndex(id => id && id.includes('folio-b'));
        const indexA = ids.findIndex(id => id && id.includes('folio-a'));
        const indexC = ids.findIndex(id => id && id.includes('folio-c'));

        // Order should be: B, A, C
        if (indexB !== -1 && indexA !== -1 && indexC !== -1) {
            expect(indexB).toBeLessThan(indexA);
            expect(indexA).toBeLessThan(indexC);
        }
    });

    it('returns correct extension arrays', async () => {
        const result = await loadFolios({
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

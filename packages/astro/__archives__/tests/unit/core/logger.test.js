import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Log from "@stnd/log";

describe('logger', () => {
    let consoleSpy;

    beforeEach(() => {
        consoleSpy = {
            log: vi.spyOn(console, 'log').mockImplementation(() => { }),
            warn: vi.spyOn(console, 'warn').mockImplementation(() => { }),
            error: vi.spyOn(console, 'error').mockImplementation(() => { }),
        };
        // Reset global config
        globalThis.__STANDARD_CONFIG__ = undefined;
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('LOG_LEVELS export', () => {
        it('exports LOG_LEVELS constant', () => {
            expect(logger.LEVELS).toBeDefined();
            expect(logger.LEVELS.DEBUG).toBe(0);
            expect(logger.LEVELS.INFO).toBe(1);
            expect(logger.LEVELS.WARN).toBe(2);
            expect(logger.LEVELS.ERROR).toBe(3);
            expect(logger.LEVELS.NONE).toBe(4);
        });
    });

    describe('level filtering', () => {
        it('shows all logs at DEBUG level', () => {
            const log = Log({ level: 'DEBUG', scope: 'Test' });

            log.debug('debug message');
            log.info('info message');
            log.success('success message');
            log.warn('warn message');
            log.error('error message');

            expect(consoleSpy.log).toHaveBeenCalledTimes(3); // debug, info, success
            expect(consoleSpy.warn).toHaveBeenCalledTimes(1);
            expect(consoleSpy.error).toHaveBeenCalledTimes(1);
        });

        it('hides debug at INFO level', () => {
            const log = Log({ level: 'INFO', scope: 'Test' });

            log.debug('debug message');
            log.info('info message');

            expect(consoleSpy.log).toHaveBeenCalledTimes(1); // only info
        });

        it('hides debug and info at WARN level', () => {
            const log = Log({ level: 'WARN', scope: 'Test' });

            log.debug('debug message');
            log.info('info message');
            log.success('success message');
            log.warn('warn message');
            log.error('error message');

            expect(consoleSpy.log).toHaveBeenCalledTimes(0);
            expect(consoleSpy.warn).toHaveBeenCalledTimes(1);
            expect(consoleSpy.error).toHaveBeenCalledTimes(1);
        });

        it('shows only errors at ERROR level', () => {
            const log = Log({ level: 'ERROR', scope: 'Test' });

            log.debug('debug message');
            log.info('info message');
            log.warn('warn message');
            log.error('error message');

            expect(consoleSpy.log).toHaveBeenCalledTimes(0);
            expect(consoleSpy.warn).toHaveBeenCalledTimes(0);
            expect(consoleSpy.error).toHaveBeenCalledTimes(1);
        });

        it('shows nothing at NONE level', () => {
            const log = Log({ level: 'NONE', scope: 'Test' });

            log.debug('debug message');
            log.info('info message');
            log.warn('warn message');
            log.error('error message');
            log.banner('1.0.0');

            expect(consoleSpy.log).toHaveBeenCalledTimes(0);
            expect(consoleSpy.warn).toHaveBeenCalledTimes(0);
            expect(consoleSpy.error).toHaveBeenCalledTimes(0);
        });
    });

    describe('legacy verbose option', () => {
        it('verbose: true sets level to DEBUG', () => {
            const log = Log({ verbose: true, scope: 'Test' });

            log.debug('debug message');

            expect(consoleSpy.log).toHaveBeenCalledTimes(1);
        });

        it('verbose: false uses default level', () => {
            const log = Log({ verbose: false, scope: 'Test' });

            log.debug('debug message');
            log.info('info message');

            // Default is INFO in development, so debug should be hidden
            expect(consoleSpy.log).toHaveBeenCalledTimes(1); // only info
        });
    });

    describe('global config', () => {
        it('reads logLevel from global config', () => {
            globalThis.__STANDARD_CONFIG__ = { logLevel: 'ERROR' };
            const log = Log({ scope: 'Test' });

            log.info('info message');
            log.error('error message');

            expect(consoleSpy.log).toHaveBeenCalledTimes(0);
            expect(consoleSpy.error).toHaveBeenCalledTimes(1);
        });

        it('explicit option overrides global config', () => {
            globalThis.__STANDARD_CONFIG__ = { logLevel: 'ERROR' };
            const log = Log({ level: 'INFO', scope: 'Test' });

            log.info('info message');

            expect(consoleSpy.log).toHaveBeenCalledTimes(1);
        });

        it('legacy verbose in global config works', () => {
            globalThis.__STANDARD_CONFIG__ = { verbose: true };
            const log = Log({ scope: 'Test' });

            log.debug('debug message');

            expect(consoleSpy.log).toHaveBeenCalledTimes(1);
        });
    });

    describe('banner', () => {
        it('displays ASCII art and version info', () => {
            const log = Log({ level: 'INFO', scope: 'Test' });

            log.banner('1.0.0', 'https://example.com');

            // Banner calls console.log multiple times for ASCII art
            expect(consoleSpy.log).toHaveBeenCalled();
            const allCalls = consoleSpy.log.mock.calls.flat().join('');
            expect(allCalls).toContain('1.0.0');
            expect(allCalls).toContain('https://example.com');
        });

        it('is hidden at NONE level', () => {
            const log = Log({ level: 'NONE', scope: 'Test' });

            log.banner('1.0.0');

            expect(consoleSpy.log).not.toHaveBeenCalled();
        });
    });

    describe('scope', () => {
        it('includes scope in output', () => {
            const log = Log({ level: 'INFO', scope: 'MyModule' });

            log.info('test message');

            const output = consoleSpy.log.mock.calls[0].join(' ');
            expect(output).toContain('MyModule');
        });
    });
});

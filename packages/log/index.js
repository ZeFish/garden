/**
 * Standard Framework Logger
 *
 * @module @stnd/core/logger
 * @category Astro Integration
 * @description Centralized logging system for Standard Framework with color
 * support and verbosity control. Provides consistent, branded log messages
 * throughout the folio with debug-level filtering.
 *
 * @param {object} options Configuration options
 * @param {string} options.scope Optional namespace for log messages
 *
 * @returns {object} Logger instance with methods: info, success, warn, error, debug, banner
 *
 * @example
 * import logger from '@stnd/core/logger';
 *
 * const log = logger({ scope: 'Markdown' });
 * log.info('Processing markdown files...');
 * log.success('Compiled 42 files');
 * log.warn('Missing frontmatter in post.md');
 * log.error('Failed to parse YAML', error);
 * log.debug('Raw block data:', blockData); // Only shows if verbose: true in config
 * log.banner('0.18.0', 'https://standard.ffp.co');
 *
 * @since 0.11.0
 */

/**
 * ANSI Color Codes
 *
 * In 1970, the ANSI X3.64 standard defined escape sequences for controlling
 * terminal displays. These special character sequences (starting with \x1b)
 * tell terminals to change text color, move the cursor, clear lines, and more.
 * Despite being 50+ years old, they still power modern terminal UIs—including
 * npm's colored output, git's diff highlighting, and this logger's output.
 *
 * We use them here to make build output scannable. Grey for metadata, cyan for
 * labels, green for success, red for errors. Your eyes can instantly spot what
 * matters without reading every word.
 *
 * @link https://en.wikipedia.org/wiki/ANSI_escape_code ANSI Escape Codes
 */

// Helpers: 24-bit (truecolor)
const rgb = (r, g, b) => `\x1b[38;2;${r};${g};${b}m`;
const bgRgb = (r, g, b) => `\x1b[48;2;${r};${g};${b}m`;

// Canonical sRGB values for common colors
const RGB = {
  black: { r: 0, g: 0, b: 0 }, // #000000
  white: { r: 255, g: 255, b: 255 }, // #FFFFFF
  grey: { r: 128, g: 128, b: 128 }, // #808080
  red: { r: 255, g: 0, b: 0 }, // #FF0000
  green: { r: 0, g: 128, b: 0 }, // #008000
  blue: { r: 0, g: 0, b: 255 }, // #0000FF
  yellow: { r: 255, g: 255, b: 0 }, // #FFFF00
  magenta: { r: 255, g: 0, b: 255 }, // #FF00FF
  cyan: { r: 0, g: 255, b: 255 }, // #00FFFF

  // Extended
  orange: { r: 255, g: 165, b: 0 }, // #FFA500
  purple: { r: 128, g: 0, b: 128 }, // #800080
  teal: { r: 0, g: 128, b: 128 }, // #008080
  pink: { r: 255, g: 192, b: 203 }, // #FFC0CB
  lime: { r: 0, g: 255, b: 0 }, // #00FF00
  navy: { r: 0, g: 0, b: 128 }, // #000080
  maroon: { r: 128, g: 0, b: 0 }, // #800000
  olive: { r: 128, g: 128, b: 0 }, // #808000
  silver: { r: 192, g: 192, b: 192 }, // #C0C0C0
  brown: { r: 165, g: 42, b: 42 }, // #A52A2A
  gold: { r: 255, g: 215, b: 0 }, // #FFD700
  indigo: { r: 75, g: 0, b: 130 }, // #4B0082
  violet: { r: 238, g: 130, b: 238 }, // #EE82EE
  sky: { r: 135, g: 206, b: 235 }, // #87CEEB
  coral: { r: 255, g: 127, b: 80 }, // #FF7F50
  salmon: { r: 250, g: 128, b: 114 }, // #FA8072
  khaki: { r: 240, g: 230, b: 140 }, // #F0E68C
  orchid: { r: 218, g: 112, b: 214 }, // #DA70D6
};

// Native 16-color ANSI (foreground) and their background counterparts
const ANSI16 = {
  reset: "\x1b[0m",
  black: "\x1b[30m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
  white: "\x1b[97m",
  grey: "\x1b[90m",
};

const BG_ANSI16 = {
  black: "\x1b[40m",
  red: "\x1b[41m",
  green: "\x1b[42m",
  yellow: "\x1b[43m",
  blue: "\x1b[44m",
  magenta: "\x1b[45m",
  cyan: "\x1b[46m",
  white: "\x1b[107m",
  grey: "\x1b[100m",
};

// Build palette that prefers ANSI16 for standard names, otherwise falls back to RGB
const colors = Object.fromEntries(
  Object.entries(RGB).map(([name, { r, g, b }]) => {
    const hasAnsi16 = ANSI16[name] !== undefined;
    return [
      name,
      {
        rgb: { r, g, b },
        fg: hasAnsi16 ? ANSI16[name] : rgb(r, g, b),
        bg: hasAnsi16 ? BG_ANSI16[name] : bgRgb(r, g, b),
        fg24: rgb(r, g, b),
        bg24: bgRgb(r, g, b),
      },
    ];
  }),
);

// Add reset (keep as string for template literal usage)
colors.reset = ANSI16.reset;

/**
 * Log Levels
 * DEBUG (0) - Most verbose, development debugging
 * INFO (1) - General information, default for development
 * WARN (2) - Warnings, default for production
 * ERROR (3) - Errors only
 * NONE (4) - Silent mode
 */
const LOG_LEVELS = {
  DEBUG: 0,
  INFO: 1,
  WARN: 2,
  ERROR: 3,
  NONE: 4,
};

/**
 * Normalize a log level from string/number/env/config.
 */
function parseLogLevel(level) {
  if (level === undefined || level === null) return undefined;
  if (typeof level === "number") return level;
  if (typeof level === "string") {
    const upper = level.trim().toUpperCase();
    if (upper in LOG_LEVELS) return LOG_LEVELS[upper];
  }
  return undefined;
}

/**
 * Get the current log level from configuration
 * Priority: explicit option > globalConfig.logLevel > environment-based default
 */
function getLogLevel(explicitLevel) {
  const explicitParsed = parseLogLevel(explicitLevel);
  if (explicitParsed !== undefined) return explicitParsed;

  const configParsed = parseLogLevel(globalThis.__STANDARD_CONFIG__?.logLevel);
  if (configParsed !== undefined) return configParsed;

  const envLevel =
    (typeof process !== "undefined" && process.env?.STND_LOG_LEVEL) ||
    (typeof process !== "undefined" && process.env?.LOG_LEVEL);
  const envParsed = parseLogLevel(envLevel);
  if (envParsed !== undefined) return envParsed;

  // Default: INFO for development, WARN for production
  const env =
    globalThis.__STANDARD_CONFIG__?.environment ||
    (typeof process !== "undefined" ? process.env?.NODE_ENV : "development");
  return env === "production" ? LOG_LEVELS.WARN : LOG_LEVELS.INFO;
}

/**
 * Create a Log instance
 *
 * @param {Object} [options={}] - Configuration options
 * @param {string|number} [options.level] - Log level: 'DEBUG', 'INFO', 'WARN', 'ERROR', 'NONE'
 * @param {string} [options.scope] - Optional namespace/scope for Log messages
 * @returns {Object} Log instance
 */
function Log(options = {}) {
  const { level: explicitLevel, scope: scopeVar = null } = options;

  // Get level lazily - reads from global config when actually used
  const getCurrentLevel = () => getLogLevel(explicitLevel);

  const prefix = `${colors.orange.fg}::${colors.yellow.fg}stnd${colors.orange.fg}::${colors.reset}`;
  const scopeText = scopeVar
    ? `${colors.blue.fg}[${scopeVar}]${colors.reset}`
    : "";

  const debugScope = scopeVar ? ` ${colors.magenta.fg}[${scopeVar}]` : "";
  const warnScope = scopeVar ? ` ${colors.yellow.fg}[${scopeVar}]` : "";
  const errorScope = scopeVar
    ? ` ${colors.red.fg}[${scopeVar}]${colors.reset}`
    : "";

  function format(levelPrefix, ...args) {
    const parts = [prefix];
    if (scopeText) parts.push(scopeText);
    if (levelPrefix) parts.push(levelPrefix);
    return [parts.join(" "), ...args];
  }

  return {
    /**
     * Log debug message (only shown if level is DEBUG)
     * @param {...any} args - Arguments to Log
     */
    debug(...args) {
      if (getCurrentLevel() <= LOG_LEVELS.DEBUG) {
        console.log(
          `${prefix}${debugScope}${colors.grey.fg}`,
          ...args,
          `${colors.reset}`,
        );
      }
    },

    /**
     * Log informational message (shown if level is INFO or lower)
     * @param {...any} args - Arguments to Log
     */
    info(...args) {
      if (getCurrentLevel() <= LOG_LEVELS.INFO) {
        console.log(...format(``, ...args));
      }
    },

    /**
     * Log success message (shown if level is INFO or lower)
     * @param {...any} args - Arguments to Log
     */
    success(...args) {
      if (getCurrentLevel() <= LOG_LEVELS.INFO) {
        console.log(
          ...format(`${colors.green.fg}✓`, ...args, `${colors.reset}`),
        );
      }
    },

    /**
     * Log warning message (shown if level is WARN or lower)
     * @param {...any} args - Arguments to Log
     */
    warn(...args) {
      if (getCurrentLevel() <= LOG_LEVELS.WARN) {
        console.warn(
          `${prefix}${warnScope} ${colors.yellow.fg}⚠`,
          ...args,
          `${colors.reset}`,
        );
      }
    },

    /**
     * Log error message (always shown unless NONE)
     * @param {...any} args - Arguments to Log
     */
    error(...args) {
      if (getCurrentLevel() <= LOG_LEVELS.ERROR) {
        console.error(
          `${prefix}${errorScope} ${colors.red.bg}⚠${colors.reset}${colors.red.fg}`,
          ...args,
          `${colors.reset}`,
        );
      }
    },

    /**
     * Log error message and throw — halts the build.
     * @param {...any} args - Arguments to log (joined into the Error message)
     * @throws {Error} Always throws after logging
     */
    fatal(...args) {
      console.error(
        `${prefix}${errorScope} ${colors.red.bg}✖${colors.reset}${colors.red.fg}`,
        ...args,
        `${colors.reset}`,
      );
      throw new Error(
        args.map((a) => (typeof a === "string" ? a : String(a))).join(" "),
      );
    },

    /**
     * Log banner message (always shown unless NONE)
     * @param {string} version - Version string to display
     * @param {string} url - URL to display (default: https://stnd.build)
     */
    banner(version, url = "https://stnd.build") {
      if (getCurrentLevel() >= LOG_LEVELS.NONE) return;

      const art = [
        `   _____ __                  __               __`,
        `  / ___// /_____ _____  ____/ /___ __________/ /`,
        `  \\__ \\/ __/ __ \\/ __ \\/ __  / __ \\/ ___/ __  /`,
        ` ___/ / /_/ /_/ / / / / /_/ / /_/ / /  / /_/ / `,
        `/____/\\__/\\__,_/_/ /_/\\__,_/\\__,_/_/   \\__,_/  `,
      ];

      console.log("");
      art.forEach((line) =>
        console.log(`${colors.yellow.fg}${line}${colors.reset}`),
      );
      console.log("");
      console.log(
        `${colors.orange.fg}:: ${colors.yellow.fg}v${version}${colors.orange.fg} :: ${colors.grey.fg}${url}${colors.reset}`,
      );
      console.log("");
    },

    /**
     * Log success message in a banner box (shown if level is INFO or lower)
     * @param {...any} args - Arguments to log
     */
    bannerSuccess(...args) {
      if (getCurrentLevel() <= LOG_LEVELS.INFO) {
        const msg = args.join(" ");
        const line = "═".repeat(msg.length + 4);
        console.log("");
        console.log("");
        console.log(`${colors.orange.fg}╔${line}╗${colors.reset}`);
        console.log(
          `${colors.orange.fg}║  ${colors.yellow.fg}${msg}${colors.orange.fg}  ║${colors.reset}`,
        );
        console.log(`${colors.orange.fg}╚${line}╝${colors.reset}`);
        console.log("");
        console.log("");
      }
    },
  };
}

// Export LOG_LEVELS for external use
Log.LEVELS = LOG_LEVELS;

// Static methods — if multiple args, first is treated as scope
const _cache = new Map();
function _scoped(scope) {
  if (!scope) return _default;
  let instance = _cache.get(scope);
  if (!instance) {
    instance = Log({ scope });
    _cache.set(scope, instance);
  }
  return instance;
}

const _default = Log();

for (const method of ["debug", "info", "success", "warn", "error", "fatal"]) {
  Log[method] = (first, ...rest) => {
    if (rest.length > 0 && typeof first === "string") {
      _scoped(first)[method](...rest);
    } else {
      _default[method](first, ...rest);
    }
  };
}

Log.banner = (version, url) => _default.banner(version, url);
Log.bannerSuccess = (...args) => _default.bannerSuccess(...args);

export default Log;

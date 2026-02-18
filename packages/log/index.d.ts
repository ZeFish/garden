/**
 * Standard Framework Log
 */

export interface LogOptions {
  level?: number | "DEBUG" | "INFO" | "WARN" | "ERROR" | "NONE";
  scope?: string | null;
}

export interface LogInstance {
  debug(...args: any[]): void;
  info(...args: any[]): void;
  success(...args: any[]): void;
  warn(...args: any[]): void;
  error(...args: any[]): void;
  fatal(...args: any[]): never;
  banner(version: string, url?: string): void;
  bannerSuccess(...args: any[]): void;
}

export interface LogLevels {
  DEBUG: 0;
  INFO: 1;
  WARN: 2;
  ERROR: 3;
  NONE: 4;
}

/**
 * Creates a new Log instance with the specified options.
 *
 * @param options - Log configuration options
 * @returns A Log instance with various logging methods
 */
declare function Log(options?: LogOptions): LogInstance;

declare namespace Log {
  const LEVELS: LogLevels;

  /** Static methods — optional first arg as scope when multiple args provided */
  function debug(scope: string, ...args: any[]): void;
  function debug(...args: any[]): void;
  function info(scope: string, ...args: any[]): void;
  function info(...args: any[]): void;
  function success(scope: string, ...args: any[]): void;
  function success(...args: any[]): void;
  function warn(scope: string, ...args: any[]): void;
  function warn(...args: any[]): void;
  function error(scope: string, ...args: any[]): void;
  function error(...args: any[]): void;
  function fatal(scope: string, ...args: any[]): never;
  function fatal(...args: any[]): never;
  function banner(version: string, url?: string): void;
  function bannerSuccess(...args: any[]): void;
}

export default Log;

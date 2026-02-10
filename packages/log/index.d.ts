/**
 * Standard Framework Log
 */

export interface LogOptions {
  level?: number | "DEBUG" | "INFO" | "WARN" | "ERROR" | "NONE";
  verbose?: boolean;
  scope?: string | null;
}

export interface LogInstance {
  debug(...args: any[]): void;
  info(...args: any[]): void;
  success(...args: any[]): void;
  warn(...args: any[]): void;
  error(...args: any[]): void;
  banner(version: string, url?: string): void;
}

/**
 * Creates a new Log instance with the specified options.
 *
 * @param options - Log configuration options
 * @returns A Log instance with various logging methods
 */
declare function Log(options?: LogOptions): LogInstance;

export default Log;

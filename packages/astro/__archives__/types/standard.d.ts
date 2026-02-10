/**
 * Standard Framework Configuration Options
 * 
 * Configuration options for the Standard Astro integration.
 */
export interface StandardConfig {
  /**
   * Custom base folder for folio discovery.
   * 
   * @example 'src/features' - Will scan src/features/** for folios
   * @example 'lib/extensions' - Will scan lib/extensions/** for folios
   * 
   * If not provided, defaults to scanning both:
   * - src/spores/** (legacy)
   * - src/folios/**
   * 
   * Note: If folioPatterns is provided, it takes precedence over folioFolder.
   */
  folioFolder?: string;

  /**
   * Full control over folio discovery patterns using glob syntax.
   * 
   * @example ['src/features/**\/*.feature.{ts,js}', 'src/extensions/**\/*.ext.{ts,js}']
   * 
   * If provided, this takes precedence over folioFolder.
   * 
   * Default patterns:
   * - 'src/spores/**\/!(_)*.spore.{ts,js}' (legacy)
   * - 'src/folios/**\/!(_)*.folio.{ts,js}'
   */
  folioPatterns?: string[];

  /**
   * Enable verbose logging during build
   */
  verbose?: boolean;

  /**
   * Additional configuration options
   */
  [key: string]: any;
}

/**
 * Generic Folio Interface for Standard Framework
 * 
 * This interface defines the base structure for folios in the Standard framework.
 * The framework itself is agnostic to specific hook types - those are defined by
 * the consuming application (e.g., apps/web).
 * 
 * A folio can define:
 * 1. Build-time infrastructure (roots) - processed during build
 * 2. Runtime hooks (any additional properties) - passed to the client
 */
export interface Folio {
  /** Unique identifier (slug) for the folio. e.g. "gallery-core" */
  id: string;
  
  /** Human readable name. e.g. "Standard Gallery" */
  name: string;
  
  /** 
   * ROOT LAYER (Infrastructure)
   * Processed by Astro at Build Time
   * 
   * These are framework-level capabilities that are handled during the build process.
   * They allow folios to inject routes, styles, scripts, and fonts into the application.
   */
  roots?: {
    /** API Routes to inject */
    routes?: Array<{
      path: string;       // e.g. "/api/upload"
      entrypoint: string; // e.g. "./api/upload.ts" (Relative to folio file)
    }>;
    
    /** Global Styles to inject (SSR) */
    styles?: string[];    // e.g. ["./styles/main.css"]

    /** Client Scripts to inject (Client) */
    scripts?: string[];   // e.g. ["./client.js"]
    
    /** 
     * Fonts to inject (CSS)
     * Automatically handles @font-face generation or package imports
     */
    fonts?: Array<{
      /** The font family name to use in CSS. e.g. "Inter" */
      family: string;
      
      /** 
       * Source of the font.
       * - "google": Google Fonts (auto-download or CDN)
       * - "local": Local files in the folio directory
       * - "package": NPM package (e.g. @fontsource/inter)
       */
      source: "local" | "package" | "google";
      
      /** 
       * File paths or package names.
       * For local: ["./fonts/Inter-Regular.woff2", "./fonts/Inter-Bold.woff2"]
       * For package: ["@fontsource/inter"]
       */
      files: string[];
      
      /** Variable font? (Reduces file count) */
      variable?: boolean;
      
      /** Weights to include if not variable. e.g. [400, 700] */
      weights?: number[];
    }>;
  };

  /**
   * APPLICATION LAYER (Custom Hooks)
   * Passed to the Client/Browser
   * 
   * The framework does not define specific hook names. Any additional properties
   * beyond 'id', 'name', and 'roots' are treated as custom hooks and will be
   * passed to the runtime for the application to use as needed.
   * 
   * Example hooks that an application might define:
   * - compass: Command palette integration
   * - atelier: Editor toolbar integration
   * - press: Content rendering integration
   * - graft: Context menu integration
   * 
   * These are defined by the consuming application, not by the framework.
   */
  [key: string]: any;
}

/**
 * Legacy alias for backward compatibility within Standard package
 * @deprecated Use Folio instead
 */
export type Spore = Folio;

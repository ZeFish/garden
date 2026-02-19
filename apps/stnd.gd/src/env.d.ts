/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />

declare module "@stnd/core";
declare module "@stnd/core/*";

declare module "@cloudflare/workers-types" {
  export interface D1Database {
    prepare(query: string): D1PreparedStatement;
    dump(): Promise<ArrayBuffer>;
    batch<T = unknown>(
      statements: D1PreparedStatement[],
    ): Promise<D1Result<T>[]>;
    exec(query: string): Promise<D1ExecResult>;
  }
  export interface D1PreparedStatement {
    bind(...values: any[]): D1PreparedStatement;
    first<T = unknown>(colName?: string): Promise<T | null>;
    run<T = unknown>(): Promise<D1Result<T>>;
    all<T = unknown>(): Promise<D1Result<T>>;
    raw<T = unknown>(): Promise<T[]>;
  }
  export interface D1Result<T = unknown> {
    results?: T[];
    success: boolean;
    error?: string;
    meta?: Record<string, unknown>;
  }
  export interface D1ExecResult {
    count: number;
    duration: number;
  }
  export interface R2Bucket {
    head(key: string): Promise<R2Object | null>;
    get(key: string): Promise<R2ObjectBody | null>;
    put(
      key: string,
      value:
        | ReadableStream
        | ArrayBuffer
        | ArrayBufferView
        | string
        | null
        | Blob,
      options?: Record<string, any>,
    ): Promise<R2Object | null>;
    delete(keys: string | string[]): Promise<void>;
    list(options?: Record<string, any>): Promise<R2Objects>;
  }
  export interface R2Object {
    key: string;
    size: number;
    etag: string;
    httpEtag: string;
    uploaded: Date;
  }
  export interface R2ObjectBody extends R2Object {
    body: ReadableStream;
    bodyUsed: boolean;
    arrayBuffer(): Promise<ArrayBuffer>;
    text(): Promise<string>;
    json<T = unknown>(): Promise<T>;
    blob(): Promise<Blob>;
  }
  export interface R2Objects {
    objects: R2Object[];
    truncated: boolean;
    cursor?: string;
  }
  export interface KVNamespace {
    get(key: string, options?: Record<string, any>): Promise<string | null>;
    put(
      key: string,
      value: string | ArrayBuffer | ReadableStream,
      options?: Record<string, any>,
    ): Promise<void>;
    delete(key: string): Promise<void>;
    list(options?: Record<string, any>): Promise<{
      keys: { name: string }[];
      list_complete: boolean;
      cursor?: string;
    }>;
  }
  export interface ExecutionContext {
    waitUntil(promise: Promise<any>): void;
    passThroughOnException(): void;
  }
}

declare module "@stnd/core/Hook" {
  const Hook: any;
  export default Hook;
}

declare module "virtual:stnd/modules" {
  export const modules: any[];
  export const instances: any[];
}

declare module "virtual:stnd/modules-metadata" {
  export const modules: any[];
}

declare module "virtual:stnd/components" {
  export const extensions: Record<string, any[]>;
}

declare module "virtual:stnd/config" {
  const config: Record<string, any>;
  export default config;
}

declare module "virtual:stnd/styles" {}

declare module "virtual:stnd/hooks" {
  export function runHook(name: string, ...args: any[]): Promise<any[]>;
  const hooks: Record<string, any[]>;
  export default hooks;
}

declare module "virtual:stnd/actions" {
  export const actions: Record<string, any>;
}

interface Env {
  DB: import("@cloudflare/workers-types").D1Database;
  GARDEN_BUCKET: import("@cloudflare/workers-types").R2Bucket;
  GARDEN_KV: import("@cloudflare/workers-types").KVNamespace;
  VECTORIZE?: any;
  AI?: any;
  RESEND_API_KEY?: string;
  JWT_SECRET?: string;
  ASTRO_SITE_URL?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_PRICE_ID?: string;
  ENVIRONMENT?: string;
}

declare module "cloudflare:workers" {
  export const env: Env;
}

declare namespace App {
  interface Locals {
    // The "Root" Context - Your main entry point
    root: import("../modules/core/models/Root").default;

    // The Visitor - the person viewing (could be anonymous or authenticated)
    visitor?: import("../modules/core/models/Visitor").default;

    // The Author - the owner of this content (if on a custom domain)
    author?: import("../modules/core/models/Author").default;

    // Cloudflare Context (Astro 6)
    cfContext?: import("@cloudflare/workers-types").ExecutionContext;

    // User session data
    user?: any;
  }
}

interface Window {
  __INITIAL_VISITOR__: App.Locals["visitor"];
  clearVisitor: () => void;
  setVisitor: (visitor: any) => void;
}

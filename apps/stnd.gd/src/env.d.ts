/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />

declare module "@stnd/astro";
declare module "@stnd/astro/*";

declare module "virtual:standard/plugins" {
  export const modules: any[];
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
    root: import("./garden/Root").default;

    // The Visitor - the person viewing (could be anonymous or authenticated)
    visitor?: import("./garden/Visitor").default;

    // The Author - the owner of this content (if on a custom domain)
    author?: import("./garden/Author").default;

    // Cloudflare Context (Astro 6)
    cfContext?: import("@cloudflare/workers-types").ExecutionContext;
  }
}

interface Window {
  __INITIAL_VISITOR__: App.Locals["visitor"];
  clearVisitor: () => void;
  setVisitor: (visitor: any) => void;
}

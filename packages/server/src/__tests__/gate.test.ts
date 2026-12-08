import { describe, expect, it } from "vitest";
import { createPasswordGate, safeEqual, safeNext } from "../gate";

describe("@stnd/server/gate", () => {
  const gate = createPasswordGate({
    envVar: "APP_PASSWORD",
    cookieName: "app_access",
    domainTag: "app-access-v1",
    publicPrefixes: ["/brand/"],
  });

  it("compares strings in constant time", () => {
    expect(safeEqual("secret", "secret")).toBe(true);
    expect(safeEqual("secret", "Secret")).toBe(false);
    expect(safeEqual("secret", "secret1")).toBe(false);
  });

  it("sanitizes post-login redirect paths", () => {
    expect(safeNext("/projets/marceau")).toBe("/projets/marceau");
    expect(safeNext("//evil.example")).toBe("/");
    expect(safeNext("/\\evil.example")).toBe("/");
    expect(safeNext("https://evil.example")).toBe("/");
    expect(safeNext(null)).toBe("/");
  });

  it("identifies public paths and prefixes", () => {
    expect(gate.isPublicPath("/login")).toBe(true);
    expect(gate.isPublicPath("/site.webmanifest")).toBe(true);
    expect(gate.isPublicPath("/assets/favicon/icon.png")).toBe(true);
    expect(gate.isPublicPath("/brand/logo.svg")).toBe(true);
    expect(gate.isPublicPath("/")).toBe(false);
    expect(gate.isPublicPath("/api/projects")).toBe(false);
  });

  it("verifies HMAC cookies derived from the shared password", async () => {
    const token = await gate.accessToken("pilot-pass");
    expect(await gate.hasAccess(`foo=bar; app_access=${token}`, "pilot-pass")).toBe(true);
    expect(await gate.hasAccess(`app_access=${token}`, "rotated-pass")).toBe(false);
    expect(await gate.hasAccess(null, "pilot-pass")).toBe(false);
  });

  it("enforces auth in middleware for pages, APIs, and missing prod secret", async () => {
    const okNext = async () => new Response("ok", { status: 200 });

    const prodNoSecret = gate.createMiddleware({
      isDev: false,
      getEnv: async () => ({}),
    });
    const res503 = await prodNoSecret(
      { url: new URL("https://app.test/"), request: new Request("https://app.test/") },
      okNext,
    );
    expect(res503.status).toBe(503);

    const devNoSecret = gate.createMiddleware({
      isDev: true,
      getEnv: async () => ({}),
    });
    const resDev = await devNoSecret(
      { url: new URL("http://localhost:4321/"), request: new Request("http://localhost:4321/") },
      okNext,
    );
    expect(resDev.status).toBe(200);

    const mw = gate.createMiddleware({
      isDev: false,
      getEnv: async () => ({ APP_PASSWORD: "secret" }),
    });

    const api401 = await mw(
      { url: new URL("https://app.test/api/items"), request: new Request("https://app.test/api/items") },
      okNext,
    );
    expect(api401.status).toBe(401);

    const page303 = await mw(
      { url: new URL("https://app.test/projects?tab=1"), request: new Request("https://app.test/projects?tab=1") },
      okNext,
    );
    expect(page303.status).toBe(303);
    expect(page303.headers.get("Location")).toBe("/login?next=%2Fprojects%3Ftab%3D1");

    const token = await gate.accessToken("secret");
    const authed = await mw(
      {
        url: new URL("https://app.test/projects"),
        request: new Request("https://app.test/projects", {
          headers: { cookie: `app_access=${token}` },
        }),
      },
      okNext,
    );
    expect(authed.status).toBe(200);
  });
});

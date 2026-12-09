import { describe, expect, it } from "vitest";
import {
  appKeyLabel,
  isValidAppKeyLabel,
  sanitizeDeviceId,
} from "../connectedApps";

describe("app key labels", () => {
  it("accepts a known app, alone or with a device", () => {
    expect(isValidAppKeyLabel("obsidian")).toBe(true);
    expect(isValidAppKeyLabel("reveal")).toBe(true);
    expect(isValidAppKeyLabel("obsidian:k3j9d0abcd12")).toBe(true);
  });

  it("refuses unknown apps, extra parts and odd characters", () => {
    expect(isValidAppKeyLabel("evil")).toBe(false);
    expect(isValidAppKeyLabel("obsidian:")).toBe(false);
    expect(isValidAppKeyLabel("obsidian:short")).toBe(false);
    expect(isValidAppKeyLabel("obsidian:abc def ghi")).toBe(false);
    expect(isValidAppKeyLabel("obsidian:abcdef:abcdef")).toBe(false);
    expect(isValidAppKeyLabel("obsidian'; DROP TABLE api_keys;--")).toBe(false);
  });

  it("only trusts device ids of the expected shape", () => {
    expect(sanitizeDeviceId("k3j9d0abcd12")).toBe("k3j9d0abcd12");
    expect(sanitizeDeviceId("../../etc")).toBe("");
    expect(sanitizeDeviceId("")).toBe("");
    expect(sanitizeDeviceId(null)).toBe("");
  });

  it("builds a label that validates", () => {
    expect(appKeyLabel("obsidian")).toBe("obsidian");
    expect(isValidAppKeyLabel(appKeyLabel("obsidian", "k3j9d0abcd12"))).toBe(true);
  });
});

import { loopbackCallback, KNOWN_APPS as APPS } from "../connectedApps";

describe("loopbackCallback (the command-line login)", () => {
  it("builds the listener URL for a port in the unprivileged range", () => {
    expect(loopbackCallback("53121")).toBe("http://127.0.0.1:53121/callback");
  });
  it("refuses anything but a plain port in range", () => {
    for (const bad of [null, "", "80", "1023", "65536", "99999", "5000/evil", "http://evil.test", "5000.1"]) {
      expect(loopbackCallback(bad)).toBeNull();
    }
  });
  it("is registered as a loopback app, with no free-form callback", () => {
    expect(APPS.garden.loopback).toBe(true);
    expect(APPS.garden.callback).toMatch(/^http:\/\/127\.0\.0\.1\//);
  });
});

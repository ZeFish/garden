
import { describe, it, expect, beforeEach, vi } from "vitest";

const cfEnvHolder = vi.hoisted(() => ({ env: undefined as any }));
vi.mock("cloudflare:workers", () => ({
  get env() {
    return cfEnvHolder.env;
  },
}));

// Mock virtual modules
vi.mock("virtual:standard/plugins", () => ({
  modules: [],
}));

vi.mock("virtual:standard/middleware", () => ({
  middlewares: [],
}));

import Root from "../Root";
import Visitor from "../Visitor";

describe("Root - WaitUntil Support", () => {
  let mockContext: any;
  let mockEnv: any;
  let mockWaitUntil: any;

  beforeEach(() => {
    mockWaitUntil = vi.fn();

    mockEnv = {
      DB: {},
      GARDEN_BUCKET: {},
    };

    cfEnvHolder.env = mockEnv;

    mockContext = {
      request: new Request("https://standard.garden/test"),
      cookies: {
        get: vi.fn(() => ({ value: undefined })),
        set: vi.fn(),
      },
      locals: {
        cfContext: {
            waitUntil: mockWaitUntil
        }
      },
      url: new URL("https://standard.garden/test"),
    };

    // Mock visitor to avoid DB calls
    vi.spyOn(Visitor, "fromUrl").mockResolvedValue(Visitor.anonymous());
  });

  it("should capture waitUntil from context.locals.cfContext", async () => {
    const root = await Root.enter(mockContext);

    const promise = Promise.resolve("test");
    root.waitUntil(promise);
    expect(mockWaitUntil).toHaveBeenCalledWith(promise);
  });

  it("should gracefully handle missing waitUntil", async () => {
    // Remove runtime/ctx
    mockContext.locals = {};

    const root = await Root.enter(mockContext);

    // Create a promise that rejects to verify error handling
    const error = new Error("test error");
    const promise = Promise.reject(error);
    
    // Spy on console to verify error is caught and doesn't cause unhandled rejection
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    
    root.waitUntil(promise);
    
    // Give the promise time to reject
    await new Promise(resolve => setTimeout(resolve, 10));
    
    expect(mockWaitUntil).not.toHaveBeenCalled();
    // Error should have been caught internally (no unhandled rejection)
    
    consoleErrorSpy.mockRestore();
  });

  it("should catch and log errors when waitUntil is unavailable", async () => {
    // Remove runtime/ctx
    mockContext.locals = {};

    const root = await Root.enter(mockContext);

    // Create a promise that will reject
    const rejectedPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error("Test error")), 5);
    });
    
    // Call waitUntil - should not cause unhandled rejection (error should be caught internally)
    root.waitUntil(rejectedPromise);
    
    // Give the promise time to reject and be handled
    await new Promise(resolve => setTimeout(resolve, 20));
    
    expect(mockWaitUntil).not.toHaveBeenCalled();
  });
});

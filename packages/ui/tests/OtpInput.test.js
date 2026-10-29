import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushSync, mount, unmount } from "svelte";
import OtpInput from "../OtpInput.svelte";

let target;
let app;

function render(props = {}) {
  app = mount(OtpInput, { target, props: { length: 4, ...props } });
  flushSync();
}
const boxes = () => [...target.querySelectorAll("input")];
const type = (index, text) => {
  const box = boxes()[index];
  box.value = text;
  box.dispatchEvent(new Event("input", { bubbles: true }));
  flushSync();
};

beforeEach(() => {
  target = document.createElement("div");
  document.body.append(target);
});
afterEach(() => {
  if (app) unmount(app);
  app = null;
  target.remove();
});

describe("OtpInput", () => {
  it("draws one box per character, named, the first one offering the code to autofill", () => {
    render({ label: "Login code" });
    expect(boxes()).toHaveLength(4);
    expect(target.querySelector('[role="group"]').getAttribute("aria-label")).toBe("Login code");
    expect(boxes()[0].autocomplete).toBe("one-time-code");
    expect(boxes()[0].getAttribute("aria-label")).toBe("Login code, 1 / 4");
  });

  it("moves to the next box after a character", () => {
    render();
    boxes()[0].focus();
    type(0, "7");
    expect(boxes()[0].value).toBe("7");
    expect(document.activeElement).toBe(boxes()[1]);
  });

  it("ignores what is not a digit", () => {
    render();
    type(0, "a");
    expect(boxes()[0].value).toBe("");
  });

  it("spreads several characters over the boxes and calls oncomplete once, with the full code", () => {
    const oncomplete = vi.fn();
    render({ oncomplete });
    type(0, "1234");
    expect(boxes().map((b) => b.value)).toEqual(["1", "2", "3", "4"]);
    expect(oncomplete).toHaveBeenCalledTimes(1);
    expect(oncomplete).toHaveBeenCalledWith("1234");
  });

  it("goes back on Backspace in an empty box", () => {
    render({ value: "12" });
    boxes()[2].focus();
    boxes()[2].dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace", bubbles: true, cancelable: true }));
    flushSync();
    expect(boxes().map((b) => b.value)).toEqual(["1", "", "", ""]);
    expect(document.activeElement).toBe(boxes()[1]);
  });

  it("accepts letters when numeric is off", () => {
    render({ numeric: false });
    type(0, "a");
    expect(boxes()[0].value).toBe("a");
  });
});

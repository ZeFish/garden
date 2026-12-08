import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { flushSync, mount, unmount } from "svelte";
import DataView from "../DataView.svelte";

let target;
let app;

const rows = [
  { id: "1", name: "Cuisine Marceau", stage: "soumission", docs: 0 },
  { id: "2", name: "Cuisine Tremblay", stage: "commande", docs: 3 },
  { id: "3", name: "Cuisine Gagnon", stage: "installation", docs: 4 },
];

const columns = [
  { key: "name", header: "Projet", primary: true },
  { key: "stage", header: "Jalon" },
  { key: "docs", header: "Documents", numeric: true },
];

const groups = [
  { value: "soumission", label: "Soumission", color: "--color-blue" },
  { value: "commande", label: "Commande", color: "--color-accent" },
  { value: "installation", label: "Installation", color: "--color-green" },
];

function render(props = {}) {
  app = mount(DataView, {
    target,
    props: {
      rows,
      columns,
      rowKey: "id",
      ...props,
    },
  });
  flushSync();
}

function clickButton(label) {
  const btn = [...target.querySelectorAll("button")].find((b) =>
    b.textContent.includes(label),
  );
  if (!btn) throw new Error(`Button not found: ${label}`);
  btn.click();
  flushSync();
}

beforeEach(() => {
  target = document.createElement("div");
  document.body.append(target);
  window.localStorage.clear();
});

afterEach(() => {
  if (app) unmount(app);
  app = null;
  target.remove();
});

describe("DataView", () => {
  it("switches cleanly between table, cards, list, and board views", () => {
    render({
      views: ["table", "cards", "list", "board"],
      groupBy: "stage",
      groups,
      viewStorageKey: "test:dataview",
    });

    expect(target.querySelector("table")).toBeTruthy();
    expect(target.querySelectorAll("tbody tr").length).toBe(3);

    clickButton("Cartes");
    expect(target.querySelector("table")).toBeNull();
    expect(target.querySelectorAll("article.card").length).toBe(3);
    expect(window.localStorage.getItem("test:dataview")).toBe("cards");

    clickButton("Liste");
    expect(target.querySelectorAll("li.dv-list-item").length).toBe(3);

    clickButton("Kanban");
    expect(target.querySelectorAll("section.dv-board-col").length).toBe(3);
  });

  it("filters rows via filter pills and search input", () => {
    render({
      searchable: true,
      searchPlaceholder: "Filtrer...",
      groupBy: "stage",
      filters: [
        { value: "all", label: "Tous", count: 3 },
        { value: "commande", label: "Commande", count: 1, color: "--color-accent" },
      ],
    });

    clickButton("Commande");
    expect(target.querySelectorAll("tbody tr").length).toBe(1);

    clickButton("Tous");
    expect(target.querySelectorAll("tbody tr").length).toBe(3);

    const input = target.querySelector('input[type="search"]');
    input.value = "Gagnon";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    flushSync();
    expect(target.querySelectorAll("tbody tr").length).toBe(1);
  });
});

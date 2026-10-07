#!/usr/bin/env node
/**
 * A snapshot of every colour, shadow and border token as the browser resolves it, per
 * theme, per system scheme, and per way of asking for a scheme. Take one before a
 * refactor and one after, and `diff` says exactly what moved: nothing else can hide.
 *
 *     node tests/styles/snapshot.mjs capture before.json
 *     ...change something...
 *     node tests/styles/snapshot.mjs capture after.json
 *     node tests/styles/snapshot.mjs diff before.json after.json
 *
 * `capture` needs Chrome or Chromium.
 */
import fs from "node:fs";
import { buildCss, tokenNames, launchBrowser, pageHtml, setTheme } from "./lib/tools.mjs";

const [command, a, b] = process.argv.slice(2);

async function capture(out) {
  const browser = await launchBrowser();
  if (!browser) throw new Error("no Chrome or Chromium available");
  const { standard, themes } = buildCss();
  const tokens = tokenNames(standard, ...Object.values(themes));
  const result = { tokens, themes: {} };
  const page = await browser.newPage();
  await page.setContent(pageHtml(standard, "", "default"));
  for (const [theme, css] of Object.entries(themes)) {
    await setTheme(page, css);
    result.themes[theme] = {};
    for (const scheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme: scheme });
      const contexts = await page.evaluate(({ tokens, theme }) => {
        const root = document.documentElement;
        const read = (el) =>
          Object.fromEntries(
            tokens.map((t) => {
              el.style.cssText = `background-color:var(${t});box-shadow:var(${t});display:block;width:1px;height:1px`;
              const cs = getComputedStyle(el);
              return [t, cs.boxShadow !== "none" ? cs.boxShadow : cs.backgroundColor];
            }),
          );
        const out = {};
        document.getElementById("nested").setAttribute("data-theme", theme);
        for (const [name, mode] of [["system", null], ["forced-light", "light"], ["forced-dark", "dark"]]) {
          root.removeAttribute("data-color-mode");
          root.setAttribute("data-theme", theme);
          if (mode) root.setAttribute("data-color-mode", mode);
          out[name] = read(document.getElementById("root-probe"));
          out[`${name} · nested`] = read(document.querySelector("#nested .p"));
          out[`${name} · .theme-dark`] = read(document.querySelector("#td .p"));
          out[`${name} · .theme-light`] = read(document.querySelector("#tl .p"));
          out[`${name} · .inverse`] = read(document.querySelector("#iv .p"));
        }
        return out;
      }, { tokens, theme });
      for (const [context, values] of Object.entries(contexts)) result.themes[theme][`${scheme} system | ${context}`] = values;
    }
  }
  await page.close();
  await browser.close();
  fs.writeFileSync(out, JSON.stringify(result));
  console.log(`${Object.keys(themes).length} themes, ${tokens.length} tokens -> ${out}`);
}

function diff(fileA, fileB) {
  const A = JSON.parse(fs.readFileSync(fileA, "utf8")), B = JSON.parse(fs.readFileSync(fileB, "utf8"));
  const added = B.tokens.filter((t) => !A.tokens.includes(t)), removed = A.tokens.filter((t) => !B.tokens.includes(t));
  if (added.length) console.log(`tokens added:   ${added.join(" ")}`);
  if (removed.length) console.log(`tokens removed: ${removed.join(" ")}`);
  const changed = {}; let compared = 0;
  for (const [theme, contexts] of Object.entries(A.themes)) {
    for (const [context, values] of Object.entries(contexts)) {
      for (const [token, value] of Object.entries(values)) {
        const other = B.themes[theme]?.[context]?.[token];
        if (other === undefined) continue;
        compared++;
        if (other !== value) ((changed[theme] ??= {})[token] ??= []).push(context);
      }
    }
  }
  const themes = Object.keys(changed);
  console.log(`${compared} comparisons; ${themes.length} theme(s) changed${themes.length ? ":" : "."}`);
  for (const theme of themes) {
    const tokens = Object.keys(changed[theme]);
    console.log(`  ${theme}: ${tokens.length} token(s), e.g. ${tokens.slice(0, 5).join(", ")}`);
  }
}

if (command === "capture" && a) await capture(a);
else if (command === "diff" && a && b) diff(a, b);
else console.log("usage: snapshot.mjs capture <out.json> | snapshot.mjs diff <before.json> <after.json>");

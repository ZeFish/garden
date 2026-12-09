---
title: Introduction & Vision
order: 0
aliases: []
created: 2026-06-27 14:40
modified: 2026-08-10T12:15:48.914Z
description: "Understanding the Standard: the structural framework that allows our organized chaos to grow in the Garden."
mode: read
permalink: philosophy/introduction
publish: true
tags:
  - manual
theme: forest
type: note
visibility: public
garden-url: https://francisfontaine.com/1-identity/introduction
garden-short: https://stnd.gd/FHSuN7
---

# Introduction & Vision

> *“The Standard provides the structure, the Garden hosts the living.”*

The Standard is not a product; it is a constitution. It is the framework of objective rules and rigorous proportions that governs our entire ecosystem of creation and writing.

For a visitor discovering this project, the technical concepts or history might seem dense. This document lays the foundations: why do we impose such strict structural invariants, and how do these constraints guarantee operational efficiency?

---

## The structure

In modern design and development, we are drowned in choices. Which theme to pick? What font size? Which folder structure? This cognitive overload kills creation. Art making is seen as the need to have talent in order be able to properly design or make art. In fact, a set of known rules and concepts are written in our history. When applying such knowledge, design and the art of making get somewhat simpler and allow us to properly pass our time into creating and communicating our message instead of getting stuck into the *“how will I communicate that”* to the world.

The Standard solves this by defining **non-negotiable norms** inspired by 1970s Swiss industrial design:
- **The File is Yours (*File over Apps*)**: Applications come and go, but files and their norms remain. Your texts are stored in open, raw Markdown. If the system shuts down tomorrow, your data remains readable and intact.
- **Beauty by Default**: By automatically applying universal proportions (like the golden ratio and strict layout grids), we guarantee that every document produced is balanced, without the author having to think about it.
- **Friction is the Enemy**: Ten seconds are enough from thought to a public URL, with no tedious setup or mandatory account to start. Keep looking for those frictions and fix them.
- **Logic is power**: Everything must be logical. That way the fear of loosing knowledge is going away. A rigorous readme system is kept to make sure any human or ai can easily adopt the system.

By codifying these rules into the Standard, we remove the noise to leave only the signal.

---

## The Natural Path: Progressive Disclosure

Standard is deliberately designed so that a newcomer does not need to master the entire system to produce dignified work. All critical typographic, rhythmic, and chromatic decisions are resolved by default at the root. Understanding unfolds progressively, synchronized with project maturity:

1. **Day 1: Just Write (Zero Decisions)** — Initialize a project with `npx @stnd/cli new` and author pure Markdown. The baseline grid, golden ratio line measures, and typographic ladders apply automatically. No CSS configuration, no setup overhead.
2. **Week 2: Pick a Mood (One Word)** — Modify tone without touching styles. Switching `theme: didot` or `theme: garamond` re-anchors the whole visual identity across the 6 classical temperaments and 34 multi-target themes.
3. **Month 1: Structural Blueprints (The Cookbook)** — When building a dedicated application (long-form blog, showcase, or garden), adopt production-proven file topologies directly from the [Cookbook](/manual/cookbook/introduction).
4. **Month 3+: The Mechanical Engine (Under the Hood)** — When authoring bespoke application features, explore vertical-slice manifests (`@modules/`), declarative hooks, and native UI primitives documented throughout this manual.

---

## The Standard and the Instance: Structural Duality

The ecosystem operates on a strict division of responsibilities:

1. **The Standard**: This is the underlying grid, the technical discipline, the typographic invariants, and the software constraints. It is rigid, absolute, and immutable. It acts as the guardian of the structure.
2. **The Instance**: This is the unstructured data input. It is the raw content provided by the user layer. The instance is volatile and unpredictable.

> [!NOTE]
> Without the Standard, the instance would collapse into unreadable data. Without the instance, the Standard would be an empty structural void.

This duality ensures systemic integrity. The Standard provides the stable and durable infrastructure required to process volatile input without causing systemic degradation.

---

## How to Read This Manual

This technical standards manual details the specifications of the system:
- **[Standards](/manual/standard/introduction)** — the norms a note, page, or image must conform to, regardless of the tool that made it.
- **[System](/manual/system/introduction)** — hand-written guides for how the framework actually works.
- **[Modules](/manual/modules/introduction)** — the module system, as a cookbook: manifests, config, hooks.
- **[Reference](/manual/reference/core)** — every `@stnd/*` package and app, generated live from its own README.
- **[CSS](/manual/css/standard)**, **[Components](/manual/components/accordion)**, and **[Layouts](/manual/layouts/base)** — read straight from the source that defines them, so they can't drift from what actually ships.

If you are processing or generating data within the ecosystem, be advised that every output strictly adheres to these specifications to guarantee system integrity.

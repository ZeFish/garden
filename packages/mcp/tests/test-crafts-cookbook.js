import assert from "node:assert/strict";
import { CRAFTS, getCraftGuide, COOKBOOK_RECIPES, getCookbookRecipe, createServer } from "../src/index.js";

console.log("=== 1. Checking Crafts Data ===");
assert.ok(CRAFTS.writer, "Writer craft exists");
assert.ok(CRAFTS.builder, "Builder craft exists");
assert.ok(CRAFTS.craftsman, "Craftsman craft exists");

const writer = getCraftGuide("writer");
assert.equal(writer.id, "writer");
assert.ok(writer.laws.length > 0);

console.log("=== 2. Checking Cookbook Data ===");
assert.ok(COOKBOOK_RECIPES.landing, "Landing recipe exists");
assert.ok(COOKBOOK_RECIPES.photo, "Photo recipe exists");

const photo = getCookbookRecipe("photo");
assert.equal(photo.slug, "photo-story");
assert.equal(photo.command, "stnd new my-photo-story --template photo");

console.log("=== 3. Checking Server Initialization ===");
const server = createServer();
assert.ok(server, "McpServer instance created successfully");

console.log("✓ All MCP crafts and cookbook tests passed!");

#!/usr/bin/env node
/**
 * Note Management CLI Tool
 * Manage notes in the local development database
 *
 * Usage:
 *   node src/scripts/manage-notes.mjs list                    # List all notes
 *   node src/scripts/manage-notes.mjs view <slug>             # View note details
 *   node src/scripts/manage-notes.mjs create <title>          # Create a new note (interactive)
 *   node src/scripts/manage-notes.mjs update <slug>           # Update an existing note
 *   node src/scripts/manage-notes.mjs delete <slug>           # Delete a note
 *   node src/scripts/manage-notes.mjs search <query>          # Search notes by title/content
 *   node src/scripts/manage-notes.mjs stats                   # Show database statistics
 */

import { execSync } from "child_process";

const COLORS = {
  reset: "\x1b[0m",
  bright: "\x1b[1m",
  dim: "\x1b[2m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
};

function log(message, color = "") {
  console.log(`${color}${message}${COLORS.reset}`);
}

function executeQuery(query) {
  try {
    const command = `wrangler d1 execute standard-garden --local --command="${query.replace(/"/g, '\\"')}"`;
    const output = execSync(command, { encoding: "utf8" });
    return output;
  } catch (error) {
    log(`Error executing query: ${error.message}`, COLORS.red);
    process.exit(1);
  }
}

function parseTableOutput(output) {
  // Extract the table portion from wrangler output
  const lines = output.split("\n");
  const tableStart = lines.findIndex((line) => line.includes("┌"));
  if (tableStart === -1) return [];

  const tableLines = lines.slice(tableStart);
  const rows = [];
  let headers = [];

  for (let i = 0; i < tableLines.length; i++) {
    const line = tableLines[i];
    if (line.includes("│")) {
      const cells = line
        .split("│")
        .filter((cell) => cell.trim())
        .map((cell) => cell.trim());

      if (i === 1) {
        headers = cells;
      } else if (i > 2 && cells.length > 0) {
        const row = {};
        cells.forEach((cell, index) => {
          row[headers[index]] = cell;
        });
        rows.push(row);
      }
    }
  }

  return rows;
}

function listNotes(limit = 20) {
  log("\n📚 Notes List", COLORS.cyan + COLORS.bright);
  log("─".repeat(80), COLORS.dim);

  const query = `SELECT slug, title, visibility, owner_id, created_at FROM notes ORDER BY created_at DESC LIMIT ${limit}`;
  const output = executeQuery(query);
  const notes = parseTableOutput(output);

  if (notes.length === 0) {
    log("No notes found.", COLORS.yellow);
    return;
  }

  notes.forEach((note, index) => {
    const date = new Date(
      parseInt(note.created_at) * 1000,
    ).toLocaleDateString();
    const visibility = note.visibility === "public" ? "🌍" : "🔒";
    log(`${index + 1}. ${visibility} ${note.slug}`, COLORS.bright);
    log(`   Title: ${note.title}`, COLORS.dim);
    log(`   Created: ${date} | Owner: ${note.owner_id}`, COLORS.dim);
    log("");
  });

  log(`Showing ${notes.length} notes`, COLORS.dim);
}

function viewNote(slug) {
  if (!slug) {
    log("Error: Please provide a slug", COLORS.red);
    log("Usage: node scripts/manage-notes.mjs view <slug>", COLORS.dim);
    process.exit(1);
  }

  log(`\n🔍 Note Details: ${slug}`, COLORS.cyan + COLORS.bright);
  log("─".repeat(80), COLORS.dim);

  const query = `SELECT * FROM notes WHERE slug = '${slug}'`;
  const output = executeQuery(query);
  const notes = parseTableOutput(output);

  if (notes.length === 0) {
    log(`Note not found: ${slug}`, COLORS.red);
    return;
  }

  const note = notes[0];
  const created = new Date(parseInt(note.created_at) * 1000).toLocaleString();
  const updated = new Date(parseInt(note.updated_at) * 1000).toLocaleString();

  log(`Title:      ${note.title}`, COLORS.bright);
  log(`Slug:       ${note.slug}`);
  log(
    `Visibility: ${note.visibility === "public" ? "🌍 Public" : "🔒 Private"}`,
  );
  log(`Owner ID:   ${note.owner_id}`);
  log(`Short ID:   ${note.short_id || "N/A"}`);
  log(`Created:    ${created}`);
  log(`Updated:    ${updated}`);
  log("");
  log("Content Preview:", COLORS.yellow);
  log("─".repeat(80), COLORS.dim);

  // Get content
  const contentQuery = `SELECT content FROM notes WHERE slug = '${slug}'`;
  const contentOutput = executeQuery(contentQuery);
  const contentRows = parseTableOutput(contentOutput);

  if (contentRows.length > 0) {
    const content = contentRows[0].content || "";
    const preview = content.substring(0, 300);
    log(preview + (content.length > 300 ? "..." : ""));
  }

  log("");
}

function deleteNote(slug) {
  if (!slug) {
    log("Error: Please provide a slug", COLORS.red);
    log("Usage: node scripts/manage-notes.mjs delete <slug>", COLORS.dim);
    process.exit(1);
  }

  log(`\n🗑️  Deleting note: ${slug}`, COLORS.red + COLORS.bright);

  // First check if note exists
  const checkQuery = `SELECT slug, title FROM notes WHERE slug = '${slug}'`;
  const checkOutput = executeQuery(checkQuery);
  const notes = parseTableOutput(checkOutput);

  if (notes.length === 0) {
    log(`Note not found: ${slug}`, COLORS.red);
    return;
  }

  const note = notes[0];
  log(`Found: ${note.title}`, COLORS.dim);

  // Delete the note
  const deleteQuery = `DELETE FROM notes WHERE slug = '${slug}'`;
  executeQuery(deleteQuery);

  log(`✓ Note deleted successfully`, COLORS.green);
}

function generateShortId() {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function createSlug(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .substring(0, 50);
}

function createNote(title, content = "", visibility = "public", ownerId = 1) {
  if (!title) {
    log("Error: Please provide a title", COLORS.red);
    log(
      'Usage: node scripts/manage-notes.mjs create "<title>" "<content>" [visibility] [owner_id]',
      COLORS.dim,
    );
    log(
      'Example: node scripts/manage-notes.mjs create "My Note" "Content here" public 1',
      COLORS.dim,
    );
    process.exit(1);
  }

  log("\n✨ Creating new note...", COLORS.cyan + COLORS.bright);
  log("─".repeat(80), COLORS.dim);

  const slug = createSlug(title);
  const shortId = generateShortId();
  const now = Math.floor(Date.now() / 1000);
  const id = `${Date.now()}-${Math.random().toString(36).substring(7)}`;

  // Check if slug already exists
  const checkQuery = `SELECT slug FROM notes WHERE slug = '${slug}'`;
  const checkOutput = executeQuery(checkQuery);
  const existing = parseTableOutput(checkOutput);

  if (existing.length > 0) {
    log(`Error: A note with slug "${slug}" already exists`, COLORS.red);
    log("Try a different title or use the update command", COLORS.dim);
    return;
  }

  // Create excerpt from content
  const excerpt = content.substring(0, 150).replace(/\n/g, " ");

  // Escape single quotes in SQL
  const safeTitle = title.replace(/'/g, "''");
  const safeContent = content.replace(/'/g, "''");
  const safeExcerpt = excerpt.replace(/'/g, "''");

  // Check if content contains frontmatter (starts with stdn-)
  let finalContent = content;
  let frontmatterProps = {};

  // Extract stdn- properties from content if present
  const stdnMatch = content.match(/^stdn-[\s\S]*?(?=\n\n|\n#|$)/m);
  if (stdnMatch) {
    const stdnLines = stdnMatch[0].trim().split("\n");
    stdnLines.forEach((line) => {
      const [key, ...valueParts] = line.split(":");
      if (key && valueParts.length > 0) {
        const value = valueParts.join(":").trim();
        frontmatterProps[key] = value;
      }
    });
    // Remove stdn- properties from content
    finalContent = content.replace(/^stdn-[\s\S]*?(?=\n\n|\n#|$)/m, "").trim();
  }

  // Use API instead of direct DB insert (content is stored in R2, not DB)
  const payload = JSON.stringify({
    title: title,
    content: finalContent,
    visibility: visibility,
    ...frontmatterProps,
  });

  try {
    const curlCommand = `curl -s -X POST http://localhost:8089/api/notes -H "Content-Type: application/json" -d '${payload.replace(/'/g, "'\\''")}'`;
    const response = execSync(curlCommand, { encoding: "utf8" });
    const result = JSON.parse(response);

    if (!result.success) {
      log(`Error: ${result.error || "Failed to create note"}`, COLORS.red);
      return;
    }

    // Slug is at root level in API response
    const actualSlug = result.slug;
    log(`✓ ${result.message || "Note created successfully!"}`, COLORS.green);
    log("");
    log(`Title:      ${title}`, COLORS.bright);
    log(`Slug:       ${actualSlug}`, COLORS.dim);
    log(
      `Visibility: ${visibility === "public" ? "🌍 Public" : "🔒 Private"}`,
      COLORS.dim,
    );
    log(
      `URL:        ${result.url || `http://localhost:8089/t/${actualSlug}`}`,
      COLORS.blue,
    );
    log("");
    return;
  } catch (error) {
    log(`Error: ${error.message}`, COLORS.red);
    log(
      "Make sure the development server is running on http://localhost:8089",
      COLORS.dim,
    );
    return;
  }
}

function updateNote(slug, content = null, title = null, visibility = null) {
  if (!slug) {
    log("Error: Please provide a slug", COLORS.red);
    log(
      'Usage: node scripts/manage-notes.mjs update <slug> "<content>" ["title"] [visibility]',
      COLORS.dim,
    );
    process.exit(1);
  }

  log(`\n📝 Updating note: ${slug}`, COLORS.cyan + COLORS.bright);
  log("─".repeat(80), COLORS.dim);

  // Build payload with only provided fields
  const payload = {};

  if (content !== null) {
    payload.content = content;
  }

  if (title !== null) {
    payload.title = title;
  }

  if (visibility !== null) {
    payload.visibility = visibility;
  }

  if (Object.keys(payload).length === 0) {
    log(
      'No updates provided. Use arguments: "<content>" ["title"] [visibility]',
      COLORS.yellow,
    );
    return;
  }

  // Use API to update the note (handles R2 storage properly)
  try {
    const payloadJson = JSON.stringify(payload);
    const curlCommand = `curl -s -X PATCH http://localhost:8089/api/notes/${slug} -H "Content-Type: application/json" -d '${payloadJson.replace(/'/g, "'\\''")}'`;
    const response = execSync(curlCommand, { encoding: "utf8" });
    const result = JSON.parse(response);

    if (!result.success) {
      log(`Error: ${result.error || "Failed to update note"}`, COLORS.red);
      return;
    }

    log(`✓ Note updated successfully!`, COLORS.green);
    log(`URL: http://localhost:8089/t/${slug}`, COLORS.blue);
    log("");
  } catch (error) {
    log(`Error: ${error.message}`, COLORS.red);
    log(
      "Make sure the development server is running on http://localhost:8089",
      COLORS.dim,
    );
  }
}

function searchNotes(query) {
  if (!query) {
    log("Error: Please provide a search query", COLORS.red);
    log("Usage: node scripts/manage-notes.mjs search <query>", COLORS.dim);
    process.exit(1);
  }

  log(`\n🔎 Searching for: "${query}"`, COLORS.cyan + COLORS.bright);
  log("─".repeat(80), COLORS.dim);

  const sqlQuery = `SELECT slug, title, excerpt, visibility FROM notes WHERE title LIKE '%${query}%' OR content LIKE '%${query}%' OR excerpt LIKE '%${query}%' LIMIT 20`;
  const output = executeQuery(sqlQuery);
  const notes = parseTableOutput(output);

  if (notes.length === 0) {
    log("No notes found.", COLORS.yellow);
    return;
  }

  notes.forEach((note, index) => {
    const visibility = note.visibility === "public" ? "🌍" : "🔒";
    log(`${index + 1}. ${visibility} ${note.slug}`, COLORS.bright);
    log(`   ${note.title}`, COLORS.dim);
    if (note.excerpt) {
      log(`   ${note.excerpt.substring(0, 80)}...`, COLORS.dim);
    }
    log("");
  });

  log(`Found ${notes.length} notes`, COLORS.dim);
}

function showStats() {
  log("\n📊 Database Statistics", COLORS.cyan + COLORS.bright);
  log("─".repeat(80), COLORS.dim);

  // Total notes
  const totalQuery = `SELECT COUNT(*) as total FROM notes`;
  const totalOutput = executeQuery(totalQuery);
  const totalRows = parseTableOutput(totalOutput);
  const total = totalRows[0]?.total || 0;

  // Public vs Private
  const publicQuery = `SELECT COUNT(*) as count FROM notes WHERE visibility = 'public'`;
  const publicOutput = executeQuery(publicQuery);
  const publicRows = parseTableOutput(publicOutput);
  const publicCount = publicRows[0]?.count || 0;

  const privateCount = total - publicCount;

  // By owner
  const ownerQuery = `SELECT owner_id, COUNT(*) as count FROM notes GROUP BY owner_id`;
  const ownerOutput = executeQuery(ownerQuery);
  const ownerRows = parseTableOutput(ownerOutput);

  log(`Total Notes:    ${total}`, COLORS.bright);
  log(`Public:         ${publicCount} 🌍`);
  log(`Private:        ${privateCount} 🔒`);
  log("");
  log("By Owner:", COLORS.yellow);
  ownerRows.forEach((row) => {
    const ownerName = row.owner_id === "1" ? "" : `User ${row.owner_id}`;
    if (ownerName) {
      log(`  ${ownerName}: ${row.count} notes`, COLORS.dim);
    } else {
      log(`  ${row.count} notes`, COLORS.dim);
    }
  });

  // Recent activity
  log("");
  log("Recent Activity:", COLORS.yellow);
  const recentQuery = `SELECT slug, title, updated_at FROM notes ORDER BY updated_at DESC LIMIT 5`;
  const recentOutput = executeQuery(recentQuery);
  const recentRows = parseTableOutput(recentOutput);

  recentRows.forEach((note, index) => {
    const date = new Date(parseInt(note.updated_at) * 1000).toLocaleString();
    log(`  ${index + 1}. ${note.title} (${date})`, COLORS.dim);
  });

  log("");
}

function showHelp() {
  log("\n📝 Note Management CLI", COLORS.cyan + COLORS.bright);
  log("─".repeat(80), COLORS.dim);
  log("");
  log("Available commands:", COLORS.yellow);
  log("  list                    List all notes (most recent first)");
  log("  view <slug>             View detailed information about a note");
  log("  create <title> [...]    Create a new note");
  log("  update <slug> [...]     Update an existing note");
  log("  delete <slug>           Delete a note by slug");
  log("  search <query>          Search notes by title or content");
  log("  stats                   Show database statistics");
  log("  help                    Show this help message");
  log("");
  log("Examples:", COLORS.yellow);
  log("  node src/scripts/manage-notes.mjs list", COLORS.dim);
  log("  node src/scripts/manage-notes.mjs view abc123", COLORS.dim);
  log(
    '  node src/scripts/manage-notes.mjs create "My Note" "Content here" public 1',
    COLORS.dim,
  );
  log(
    '  node src/scripts/manage-notes.mjs update abc123 "New content"',
    COLORS.dim,
  );
  log("  node src/scripts/manage-notes.mjs delete abc123", COLORS.dim);
  log('  node src/scripts/manage-notes.mjs search "epistemic"', COLORS.dim);
  log("  node src/scripts/manage-notes.mjs stats", COLORS.dim);
  log("");
}

// Main CLI
const args = process.argv.slice(2);
const command = args[0];

switch (command) {
  case "list":
    listNotes();
    break;
  case "view":
    viewNote(args[1]);
    break;
  case "create":
    createNote(args[1], args[2], args[3], args[4]);
    break;
  case "update":
    updateNote(args[1], args[2], args[3], args[4]);
    break;
  case "delete":
    deleteNote(args[1]);
    break;
  case "search":
    searchNotes(args.slice(1).join(" "));
    break;
  case "stats":
    showStats();
    break;
  case "help":
  default:
    showHelp();
    break;
}

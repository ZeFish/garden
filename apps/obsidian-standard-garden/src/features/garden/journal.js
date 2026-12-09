"use strict";

// The sync journal: one line per thing the garden did or refused, kept in the
// plugin folder. A sync that may one day run on its own has to say what it did
// and why it declined; this is where it says it.
//
// Line format (tab separated): ISO time, EVENT, note, detail.

const MAX_CHARS = 200_000; // trimmed to half when exceeded: weeks of history, never a runaway file

function formatJournalLine(when, event, name = "", detail = "") {
  // A tab or a newline inside a field would break the one-line-one-event rule.
  const clean = (v) => String(v ?? "").replace(/[\t\r\n]+/g, " ").trim();
  return [new Date(when).toISOString(), clean(event).toUpperCase(), clean(name), clean(detail)].join("\t");
}

// Keeps the newest half, starting on a whole line.
function trimJournal(text, maxChars = MAX_CHARS) {
  if (text.length <= maxChars) return text;
  const tail = text.slice(text.length - Math.floor(maxChars / 2));
  const firstBreak = tail.indexOf("\n");
  return firstBreak === -1 ? tail : tail.slice(firstBreak + 1);
}

function lastLines(text, count) {
  const lines = String(text || "").split("\n").filter(Boolean);
  return lines.slice(Math.max(0, lines.length - count));
}

class SyncJournal {
  constructor(app, dir) {
    this.app = app;
    this.path = `${dir}/sync-journal.log`;
    this._queue = Promise.resolve(); // appends run one after the other, in order
  }

  // Never throws and never blocks a sync: a journal that cannot be written must
  // not stop the garden from publishing.
  log(event, name, detail) {
    const line = formatJournalLine(Date.now(), event, name, detail) + "\n";
    this._queue = this._queue.then(() => this._append(line)).catch((err) => {
      console.warn("Standard: could not write the sync journal:", err);
    });
    return this._queue;
  }

  async _append(line) {
    const adapter = this.app.vault.adapter;
    if (!(await adapter.exists(this.path))) {
      await adapter.write(this.path, line);
      return;
    }
    const stat = await adapter.stat(this.path);
    if (stat && stat.size > MAX_CHARS) {
      await adapter.write(this.path, trimJournal(await adapter.read(this.path)) + line);
    } else {
      await adapter.append(this.path, line);
    }
  }

  async tail(count = 300) {
    const adapter = this.app.vault.adapter;
    if (!(await adapter.exists(this.path))) return [];
    return lastLines(await adapter.read(this.path), count);
  }
}

module.exports = { SyncJournal, formatJournalLine, trimJournal, lastLines, MAX_CHARS };

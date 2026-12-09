---
title: "Synchronize Your Vault"
description: "How a sync decides, which side wins, what it never does, and what to do when it asks for you."
aliases: []
mode: read
permalink: "publish/sync"
publish: true
tags: []
type: note
visibility: public
order: 30
---

<a id="sync"></a>
<a id="synchronisation"></a>
# Synchronize Your Vault

The Obsidian plugin and the `garden` command run **the same sync engine**: given the same folder and the same garden, they decide the same thing for every note. Use either, or both. The plugin's command is *Sync all published notes*; the terminal's is `garden sync <folder>`.

A sync first **plans** (it reads, and changes nothing), shows the plan, and only then **applies** what you approved. The plugin shows a preview with a checkbox per note; `garden sync` prints the plan and applies it with `--apply`.

## Which notes take part

A note is synchronized only if its front matter has **both**:

- `publish:` set to `true` or to a date (`2026-12-09`), and
- `visibility:` set to `public`, `unlisted` or `private`.

Anything else stays on your computer and is never compared. A note in an ignored folder is never read. A note whose `permalink:` or name is already another note's address is flagged, never overwritten.

## What the plan says, note by note

| Plan | Meaning |
| --- | --- |
| **current** | Same words online and here. Dates are not compared. Nothing to do. |
| **create** | Not online yet: it will be published. |
| **update** | This file is newer: it will replace the online copy. |
| **pull** | The online copy is newer: it will replace this file, after a backup. |
| **download** | Only online: it will be created in your folder. |
| **conflict** | The text differs and the dates cannot say which is newer, or two files claim one online note. Nothing is done: you choose. |
| **blocked** | A file the note shows cannot be found in your folder. Nothing is sent: see below. |

"Same words" ignores what the tools write (`garden-url`, `garden-short`, `modified`, a `permalink` that only repeats the online address) and compares files by content. When the text differs, the note's own `modified` date decides (with a one-minute margin), and the file's date against the server's is only the fallback for a note with no `modified`.

## Sync direction

The plugin's **Sync direction** setting, or `garden sync --policy merge|local`:

| | **Two-way** (`merge`, the default) | **Push** (`local`) |
| --- | --- | --- |
| Changed here | Sent, unless the online copy is newer | Sent |
| Online copy newer | **Pulled into your file** (the previous version is saved in `.garden/backups/`) | Replaced by your file |
| Differs, dates cannot tell | A conflict, for you | Replaced by your file |
| Only online | Downloaded | Left alone |

*Push* never changes your files because of what happens online. *Two-way* lets you write on the web and find it in your vault. Either way **a sync never removes a note, online or here.**

## Files

A file a note shows is **hosted by its content** (its SHA-256 is in its address), so sending it twice is free and swapping a picture is seen as a change. This covers `![[photo.jpg]]`, `![alt](photo.jpg)`, a plain link to a file (`[[paper.pdf]]`, `[[plan.zip|the plan]]`, which stays a link), and the front matter keys that name a file (a cover, a favicon). Your file is not rewritten: only the copy sent points at the hosted file.

**A note that shows a file the engine cannot find is *blocked*, even when its text matches the online copy.** Its online copy then shows that file broken, and nothing here can repair it: put the file back in your folder and sync again. A name that matches no file (`[[Node.js]]`) is a link to a note and is left alone.

Notes embedded in a note (`![[Other note]]`, `![[Other note#Section]]`, `![[Other note#^block]]`) are sent as their text (front matter left out, three levels deep at most, a loop left as written). Your file keeps the embed; changing the embedded note makes the note that embeds it newer. Because a pull would flatten the embeds into the file, a newer online copy of such a note is always a conflict, never a pull.

A note with a `password:` keeps the word on your computer: the garden stores it as a hash, and a pull keeps the word your file already has.

## When a file cannot come down

A protected note's files are served only by a signed address. A pull or download that cannot get a file does not lose the note: it comes down with that link as it is online, and the sync tells you which file.

## Deleting

**A sync deletes nothing.** A note missing from your folder is not a deletion, and a note missing online is not either. Deleting is always an explicit act: the plugin's *Follow up on online notes* option, which asks before it removes the online copy of a note you deleted, `garden unpublish`, or the API.

Deleting through the API does not destroy at once: the note is hidden and **kept for 30 days**, after which the nightly compost destroys it. Writing it again (the same short link, or the same address) before then **brings it back**, with its files. The sync reads these deletions: a file edited after its note was deleted online publishes it again; a file not edited since is a conflict for you, and under *Push* your folder wins.

<a id="download"></a>
## Notes to download

A note that exists online but has no file in your vault has nowhere to show a status badge, so the panel header shows a **↓ N** counter instead. Click it (or run *Download new notes from garden*) to bring those notes into your vault, with their files. A note already in your vault under another name is recognised by its short link, so it is not duplicated. Under *Push* nothing is ever brought down.

<a id="ignored-folders"></a>
## Ignored folders

Some folders should never reach the Garden. List them in **Settings → Publication → Ignored folders** (comma-separated, e.g. `Utopie, Archive, Private`), or **right-click a folder** in the file explorer and choose **Garden: ignore this folder** (the same entry reads **stop ignoring** once it is listed).

The Garden then ignores those folders entirely:

- nothing in them is published or synced, even with `publish: true`;
- they show no status badge;
- Mycelium neither suggests them as links nor offers suggestions inside them;
- they don't appear in feeds.

A subfolder inherits its parent's setting, and names are matched without regard to capitals.

<a id="follow-up"></a>
## Following your deletions

When **Follow up on online notes** is on (the default), deleting a published note in your vault, moving it to an ignored folder, or setting `publish: false` makes the plugin ask whether the online copy should go too. Renaming a note keeps its online note: the short link in `garden-short` ties them together, so the address can change without losing views or links.

## Automatic synchronization

The **Automatic synchronization** switch makes the plugin check, 5 seconds after Obsidian starts and then every 5 minutes, whether the open note is still up to date, so its status badge stays truthful. It never uploads or overwrites anything by itself.

## For tools and agents

- `GET /api/publish?includeContent=true&includeDeleted=true` returns the notes (each with `slug`, `nano_id`, `hash`, `updated_at`, `frontmatter`, and the content) and `deleted: [{slug, nano_id, deleted_at}]`.
- `PUT /api/publish/:slug` accepts `base_hash` (the hash last seen: a `409 stale` answers if the note changed since) and `force`. A note is found by its `garden-short` first, then by its address, so a rename updates in place.
- `DELETE /api/publish/:slug` hides the note for 30 days (see above).
- The engine itself is `@stnd/garden`'s `createEngine({ folder, garden, policy })`: it decides with a pure core and acts through a *folder* port and a *garden* port, so an editor or an agent can embed it.

## See also

- [Note status & colors](/guide/publish/status)
- [Settings & commands](/guide/publish/obsidian-reference)
- [CLI Reference](/guide/reference/cli)

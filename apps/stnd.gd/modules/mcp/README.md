# Garden MCP Module

Exposes a read-only Model Context Protocol (MCP) Streamable HTTP endpoint and an `llms.txt` index for every public Standard Garden.

## Endpoints

- `/mcp` and `/llms.txt` — for verified custom domains (resolved from `root.author`)
- `/@[username]/mcp` and `/@[username]/llms.txt` — for hosted gardens on `standard.garden`

## Tools

- `list_notes` — list public, live, non-password-protected notes
- `search_notes` — keyword search across public, live notes
- `read_note` — read a public note's markdown and metadata by slug
- `list_links` — inspect backlinks and outgoing links for a public note

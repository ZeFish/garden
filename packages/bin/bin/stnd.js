#!/usr/bin/env node

import { createFolio } from '../src/commands/create-folio.js';
import { createGarden } from '../src/commands/create-garden.js';

// process.argv looks like: [node_path, bin_path, command, ...args]
const [, , command, ...args] = process.argv;

async function main() {
  switch (command) {
    case 'folio':
    case 'create': // Alias: stnd create <name>
      await createFolio(args);
      break;

    case 'build':
    case 'new':
      await createGarden(args);
      break;

    case 'help':
    case undefined:
      console.log(`
🌿 Standard Garden CLI
----------------------
Usage:
  stnd folio <name>   Create a new vertical slice
      `);
      break;

    default:
      console.error(`Unknown command: ${command}`);
      process.exit(1);
  }
}

main();

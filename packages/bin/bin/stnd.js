#!/usr/bin/env node

import { createPlugin } from '../src/commands/create-plugin.js';
import { createGarden } from '../src/commands/create-garden.js';

// process.argv looks like: [node_path, bin_path, command, ...args]
const [, , command, ...args] = process.argv;

async function main() {
  switch (command) {
    case 'plugin':
    case 'create': // Alias: stnd create <name>
      await createPlugin(args);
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
  stnd plugin <name>   Create a new vertical slice
      `);
      break;

    default:
      console.error(`Unknown command: ${command}`);
      process.exit(1);
  }
}

main();

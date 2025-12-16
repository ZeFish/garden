#!/usr/bin/env node

import { program } from 'commander';
import { login } from '../src/commands/login.js';
import { whoami } from '../src/commands/whoami.js';

import { note } from '../src/commands/note.js';

program
    .name('standard')
    .description('Standard Garden CLI')
    .version('0.1.0');

program
    .command('login')
    .description('Authenticate with your Standard Garden API key')
    .action(login);

program
    .command('whoami')
    .description('Check current authenticated user')
    .action(whoami);

program.addCommand(note);

program.parse();

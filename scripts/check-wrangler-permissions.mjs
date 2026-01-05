#!/usr/bin/env node
import { spawnSync } from 'child_process';

function run(cmd, args = []) {
  const res = spawnSync(cmd, args, { stdio: 'pipe', env: process.env, encoding: 'utf8' });
  return res;
}

console.log('\nChecking wrangler authentication and Pages permissions...\n');

// Ensure .env is sourced if present
try {
  const fs = await import('fs');
  if (fs.existsSync('.env')) {
    const dotenv = await import('dotenv');
    dotenv.config({ path: '.env' });
  }
} catch (e) {
  // ignore
}

const whoami = run('npx', ['wrangler', 'whoami']);
if (whoami.status !== 0) {
  console.error('✘ wrangler whoami failed. Are you authenticated? Try `npx wrangler login` or set CLOUDFLARE_API_TOKEN in your environment.');
  console.error(whoami.stdout || whoami.stderr);
  process.exit(1);
}

console.log((whoami.stdout || whoami.stderr).toString());

// Try pages project list - if permission issue occurs we'll get a 403/permission message
const pagesList = run('npx', ['wrangler', 'pages', 'project', 'list']);
if (pagesList.status === 0) {
  console.log('\n✔ Wrangler can list Pages projects. Pages:Edit likely available.');
  console.log((pagesList.stdout || pagesList.stderr).toString());
  process.exit(0);
}

const stderr = (pagesList.stderr || '').toString();
const stdout = (pagesList.stdout || '').toString();

console.error('\n✘ Wrangler failed when calling Pages API.');
if (/403|Authentication error|code: 10000/i.test(stderr + stdout)) {
  console.error('\nDetected authentication/permission error (403 / code:10000).');
  console.error('Likely missing required scopes for remote preview. Ensure the API token has the following:');
  console.error('\n  • Account: Read');
  console.error('  • Cloudflare Pages: Edit');
  console.error('  • Workers Scripts: Edit (or at least Scripts:Read/Write)');
  console.error('\nEdit the token at https://dash.cloudflare.com/profile/api-tokens or create a new token with the listed scopes.');
  console.error('\nIf you prefer to skip remote preview, run `npm run dev` or unset CLOUDFLARE_API_TOKEN.');
} else {
  console.error('\nUnexpected error from Wrangler:');
  console.error(stdout);
  console.error(stderr);
}

process.exit(1);

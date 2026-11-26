---
name: github-workflow-ops
description: Diagnose and fix GitHub Actions runner/secret/workflow issues for this repo. Use when the user asks why CI/deploy/release failed, how to switch between GitHub-hosted and self-hosted runners, or where to place/rotate tokens (CLOUDFLARE_API_TOKEN, REPO_SYNC_TOKEN; npm uses Trusted Publishing, no token).
---

# GitHub Workflow Ops

Operate and troubleshoot GitHub Actions in this monorepo: runner mode toggles, token scope/source, and failed workflow diagnostics.

## When to use this skill

- The user asks why a workflow failed (CI, release, deploy, sync).
- The user asks where a secret should live (repo vs environment).
- The user asks how to switch runner type (`ubuntu-latest` vs `self-hosted`).
- The user is blocked by token expiration/rotation (notably npm 90-day tokens).
- The user asks if deployment/release is wired correctly on push.

## Inputs

- Repository: `ZeFish/utopie`
- Workflow files in `.github/workflows/`
- Repo variable: `RUNNER_LABEL`
- Secrets to validate:
  - npm needs **no secret**: releases use Trusted Publishing (OIDC), configured per package on npmjs.com (`ZeFish/utopie` · `release-packages.yml` · environment `npm`, "Allow npm publish" checked)
  - `CLOUDFLARE_API_TOKEN` (or fallback `CLOUDFLARE_API_KEY`)
  - `REPO_SYNC_TOKEN` (mirrors the monorepo into standalone public repos)
- Optional environment scopes: `production`, `npm`, `copilot`

## Safety boundaries

- Never print secret values, only presence/absence and timestamps.
- Never rotate or delete secrets unless explicitly requested.
- Never change unrelated workflow behavior while diagnosing.
- Prefer non-destructive checks first (`gh run view`, `gh secret list`, `gh variable list`).

## Execution workflow

1. **Identify failing run and step**
   - `gh run list --limit 20`
   - `gh run view <run-id> --log-failed`
   - Extract the first root-cause failure, not downstream noise.

2. **Validate runner mode**
   - Check `RUNNER_LABEL`: `gh variable list --repo ZeFish/utopie`
   - Confirm workflows use `runs-on: ${{ vars.RUNNER_LABEL || 'ubuntu-latest' }}`.
   - If requested, switch mode:
     - GitHub-hosted: `gh variable set RUNNER_LABEL --repo ZeFish/utopie --body 'ubuntu-latest'`
     - Self-hosted: `gh variable set RUNNER_LABEL --repo ZeFish/utopie --body 'self-hosted'`

3. **Validate token scope/location**
   - Repo secrets: `gh secret list --repo ZeFish/utopie`
   - Environment secrets (if relevant): `gh secret list --repo ZeFish/utopie --env <name>`
   - Match each workflow job `environment:` with where the secret actually exists.

4. **Apply minimal workflow fixes**
   - If token key mismatch, add fallback expression in workflow env.
   - If environment mismatch, set/adjust `environment:` on the job.
   - If CI warnings are runtime deprecations (e.g., Node 20 action runtime), update node versions in workflows.
   - Keep changes surgical and explain exactly what changed.
   - Sync docs in the same pass if workflow changes alter documented commands or architecture in `README.md`.

5. **Verify wiring**
   - Re-check workflow YAML for expected `runs-on`, `environment`, and secret expressions.
   - If needed, trigger a manual run and inspect failed/success logs.

## Output contract

- Report exactly:
  - Root cause(s)
  - Files changed
  - Which secret/variable scopes are now expected
  - One-line operator action if anything remains (example: “add `CLOUDFLARE_API_TOKEN` to production environment”)
- Keep output concrete, no vague recommendations.

## Examples

1. **“Why did Release packages fail?”**
   - Diagnose failed step from logs.
   - If it is an npm `E404` on `PUT`, check the Trusted Publisher of the failing package on npmjs.com (repo, workflow filename, environment `npm`, "Allow npm publish"), and that no `NPM_TOKEN` / `NODE_AUTH_TOKEN` is set in the job (a token overrides OIDC).
   - Patch workflow or secret scope mismatch.

2. **“Use GitHub runners until I run out, then mine.”**
   - Configure `RUNNER_LABEL` variable.
   - Set workflows to `runs-on: ${{ vars.RUNNER_LABEL || 'ubuntu-latest' }}`.
   - Provide one-command toggle instructions.

3. **“Wrangler says CLOUDFLARE_API_TOKEN is missing.”**
   - Check workflow secret expression and environment scope.
   - Confirm secret presence with `gh secret list` for both repo and target environment.
   - Patch workflow to consume the available token key reliably.

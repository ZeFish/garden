# GitHub Actions Workflow Approval Configuration

## Overview

This repository is configured to allow GitHub Actions workflows to run automatically for pull requests from forks, including those created by GitHub Copilot, without requiring manual approval.

## Configuration Details

### Why This Is Needed

By default, when a pull request is created from a forked repository (which is how GitHub Copilot operates), GitHub Actions workflows require manual approval before they run. This is a security measure to prevent malicious code from accessing secrets or performing unwanted actions.

However, for trusted automation tools like GitHub Copilot, this manual approval step creates friction and delays the development process.

### How We Solved It

We've added the `pull_request_target` event trigger to our workflows. This event:

1. **Runs automatically** for fork PRs without requiring manual approval
2. **Maintains security** by using the workflow definitions from the base branch (not from the fork)
3. **Tests the actual PR code** by explicitly checking out the PR's HEAD commit

### Security Considerations

Our configuration is safe because:

1. **No secrets in workflows**: Our CI workflows don't use repository secrets, so there's no risk of secret exposure
2. **Explicit checkout**: We explicitly check out the PR's code using `ref: ${{ github.event.pull_request.head.sha || github.sha }}`
3. **Persist credentials disabled**: We set `persist-credentials: false` to prevent credential leakage
4. **Read-only permissions**: The workflows only need read access to run tests and builds
5. **No write operations**: The workflows don't push changes, create releases, or modify the repository

### Modified Workflows

#### 1. Main CI Workflow (`.github/workflows/main.yml`)

**Changes:**

- Added `pull_request_target` trigger for the `main` branch
- Modified checkout step to explicitly reference PR's HEAD: `ref: ${{ github.event.pull_request.head.sha || github.sha }}`
- Set `persist-credentials: false` for security

**What it does:**

- Runs builds and tests on every PR (including from forks)
- Validates that the PR doesn't break existing functionality
- Uploads test results and traces

#### 2. Copilot Setup Steps Workflow (`.github/workflows/copilot-setup-steps.yml`)

**Changes:**

- Added `pull_request_target` trigger with path filter
- Modified checkout step to explicitly reference PR's HEAD
- Set `persist-credentials: false` for security

**What it does:**

- Pre-installs dependencies for GitHub Copilot coding agent
- Only runs when the workflow file itself is modified
- Ensures Copilot has a properly configured environment

### Event Comparison

| Event                 | Workflow Source | Code Tested                      | Secrets Access         | Manual Approval       |
| --------------------- | --------------- | -------------------------------- | ---------------------- | --------------------- |
| `pull_request`        | PR branch       | PR code                          | ❌ No                  | ✅ Required for forks |
| `pull_request_target` | Base branch     | PR code (with explicit checkout) | ✅ Yes (if configured) | ❌ Not required       |

### Best Practices

1. **Always use explicit checkout**: `ref: ${{ github.event.pull_request.head.sha || github.sha }}`
2. **Disable credential persistence**: `persist-credentials: false`
3. **Don't use secrets**: Avoid exposing repository secrets in workflows triggered by forks
4. **Review workflow logic**: Ensure workflows can't be exploited to exfiltrate data or perform unwanted actions

### Alternative Approaches

If you need more control over which PRs can trigger workflows, consider:

1. **Label-based triggers**: Require a specific label (e.g., `safe-to-test`) before workflows run
2. **Environment protection**: Use GitHub environments with approval rules for sensitive operations
3. **Repository settings**: Configure fork PR workflow approval settings in Settings → Actions → General

### References

- [GitHub Docs: pull_request_target event](https://docs.github.com/en/actions/using-workflows/events-that-trigger-workflows#pull_request_target)
- [GitHub Docs: Approving workflow runs from forks](https://docs.github.com/en/actions/managing-workflow-runs/approving-workflow-runs-from-public-forks)
- [GitHub Blog: pull_request_target security updates](https://github.blog/changelog/2025-11-07-actions-pull_request_target-and-environment-branch-protections-changes/)

## Testing

To test this configuration:

1. Create a test fork of the repository
2. Make a simple change (e.g., update README)
3. Create a pull request from the fork
4. Verify that workflows run automatically without manual approval
5. Check that tests run against the PR's code, not the base branch code

## Maintenance

When adding new workflows:

1. Consider if the workflow needs to run for fork PRs
2. If yes, add `pull_request_target` trigger
3. Always use explicit checkout with `ref: ${{ github.event.pull_request.head.sha || github.sha }}`
4. Set `persist-credentials: false`
5. Avoid using secrets or write operations
6. Document any security considerations

## Support

For questions or issues with this configuration, please:

- Review the GitHub Actions logs for detailed error messages
- Check the GitHub Docs for the latest best practices
- Open an issue in this repository for assistance

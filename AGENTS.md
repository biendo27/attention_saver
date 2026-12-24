<!-- ak-managed-codex-pointer-engineer-start -->
## AgentKit engineer kit rules for Codex

If you are Codex (the OpenAI Codex CLI or IDE agent), read `.codex/AGENTS.md` before you start any task in this repository and follow the rules in it. AgentKit installed them for Codex, which does not load that file on its own. Other agents can ignore this section.
<!-- ak-managed-codex-pointer-engineer-end -->

## Attention Gitflow

Before editing, follow [Branches and releases](docs/development.md#branches-and-releases). Fetch origin, inspect the current worktree and preserve unrelated work. Repository branch policy takes precedence over generic skill defaults.

- Use `develop` for integration. Start `feature/<slug>` or maintenance work from current `origin/develop` and target develop explicitly. Do not bump the version on these branches.
- Only cut `release/X.Y.Z` from tested develop or `hotfix/X.Y.Z` from current main for an authorized release. Set the matching higher version. Limit release stabilization to fixes, docs and tests. Never submit a feature directly to main.
- Open a draft PR. Require review, resolved conversations, **Gitflow / <target>** and **Verify extension**. Use a merge commit. Never force-push, bypass rules or manually move a tag.
- After production merge, verify the release, Store state and back-merge PRs into develop and active release branches. Preserve main, develop and gh-pages. Keep private plans and credentials out of commits.

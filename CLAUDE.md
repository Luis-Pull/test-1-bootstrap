# Pull requests

How a change reaches the main branch of this repository: the rules for an AI assistant that works in it. The guide for people is `.github/CONTRIBUTING.md`, in Spanish.

- **Branch.** Work in a branch that starts from `origin/main`. Never commit to the main branch, and never push to it.
- **Title.** `type: description` or `type(scope): description`. The types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`. The scope is optional, and has only lowercase letters without accents, digits, `.`, `-`, `_` and `/`. A `!` before the colon marks an incompatible change. The check `Pull request title` verifies the title.
- **Description.** Use `.github/pull_request_template.md`: keep its three headings, What, Why and How it was tested, and write each section.
- **Before a push.** Run what the check of the technology of the repository runs, and fix what fails. The commands are in the section "El check de la tecnología" of `.github/CONTRIBUTING.md`.
- **Review before a push.** Each push to a pull request is reviewed with AI on GitHub, and each of those reviews is paid. Review the changes here first, and push the corrections together. `.github/review/guidance.md`, when the repository has it, is the context of that review: apply it to a review of the changes.
- **Protected files.** Only an admin of the repository changes `.github/`, `.githooks/`, `.claude/`, `AGENTS.md`, `CLAUDE.md`, `.gitleaks.toml`, `.gitleaksignore` and `bin/contributor-setup`. Do not change them for another person: the check `Protected files` fails their pull request. Say which change is needed, for an admin to make it.
- **Secrets.** Never commit a credential, a token or a key. A hook rejects the commit, and the check `Secret detection` rejects the pull request. Do not skip the hook with `--no-verify`.
- **Signed commits.** GitHub merges only commits with a verified signature. Do not turn off the signature of a commit, and do not change the signing configuration of the clone: `bin/contributor-setup` sets it.
- **No attribution to an AI.** A commit, a title and a description never name an AI assistant, its model or its maker: no `Co-Authored-By` line of an assistant, and no line that says what generated the change. The author of a change is the person who proposes it.
- **Merge.** Only an admin merges a pull request: do not merge one.

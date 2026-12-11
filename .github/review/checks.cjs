'use strict';

// The checks of the head commit of a pull request that the review waits for.

// The checks that the ruleset of the main branch requires, besides the status
// of the review itself. The review waits for them, and for no other check: a
// check that the repository adds does not delay the review and does not stop
// it.
// Each one must have run and succeeded. A check that is missing is not a check
// that passes: its workflow can be disabled, or GitHub may not have created it
// yet for a commit that was just pushed.
const REQUIRED = ['Protected files', 'Pull request title', 'Secret detection'];

// The check of the technology of the repository, or null: the main branch
// requires it too. Nothing is sent to the AI provider, and nothing is paid,
// for a pull request whose tests fail.
const technology = require('./technology.cjs');

/** The reason why the required checks of the commit do not all pass now, or null when they do. */
module.exports = async function reasonOfChecks({ github, context, sha }) {
  const { owner, repo } = context.repo;
  const runs = await github.paginate(github.rest.checks.listForRef, { owner, repo, ref: sha, filter: 'all', per_page: 100 });

  // A check that ran again has several runs: the last one counts, as on the page of the pull request.
  const checks = new Map();

  for (const check of [...runs].sort((first, second) => first.id - second.id)) {
    checks.set(check.name, check);
  }

  for (const name of technology === null ? REQUIRED : [...REQUIRED, technology]) {
    const check = checks.get(name);

    if (!check) {
      return `the check "${name}" has not run`;
    }

    if (check.status !== 'completed') {
      return `the check "${name}" has not completed`;
    }

    if (check.conclusion !== 'success') {
      return `the check "${name}" does not pass: it is ${check.conclusion}`;
    }
  }

  return null;
};

module.exports.REQUIRED = REQUIRED;

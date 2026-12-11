'use strict';

// Decides whether the AI reviews a pull request now. It reviews a revision
// once, and only when the required checks of the pull request have passed: nothing is
// sent to the AI provider, and nothing is paid, for a pull request with a
// check that fails, like a title that is not valid or a secret in a commit.
//
// It runs each time that a workflow of the pull requests completes, and it
// decides with the state that the pull request has then: a run that comes too
// early does nothing, and the run of the last check starts the review.
//
// A revision whose review is clean, and that was not handed over to a person
// because a check did not pass then, is handed over when its checks pass.

const language = require('./language.cjs');
const handoff = require('./handoff.cjs');
const reasonOfChecks = require('./checks.cjs');
const status = require('./status.cjs');

module.exports = async function gate({ github, context, core, env }) {
  const { owner, repo } = context.repo;
  const run = context.payload.workflow_run;

  // The branch of the run names the pull request. The branch of a fork is not one of this repository.
  if (!run.head_branch || run.head_repository?.full_name !== `${owner}/${repo}`) {
    core.info('The run is not the one of a branch of this repository: nothing is reviewed.');

    return;
  }

  // Before any status: a language that the review does not have stops it.
  const texts = language(env.REVIEW_LANGUAGE);

  // A person who runs this workflow again asks for a new review of the revision.
  const again = Number(env.RUN_ATTEMPT ?? 1) > 1;

  /** The reason why the pull request is not reviewed now, or null when it is. */
  async function reasonToWait(pull) {
    if (pull.draft) {
      return 'it is a draft';
    }

    if (pull.user?.login === 'dependabot[bot]') {
      return 'it is a pull request of Dependabot';
    }

    const reason = await reasonOfChecks({ github, context, sha: pull.head.sha });

    if (reason !== null) {
      return reason;
    }

    if (again) {
      return null;
    }

    const reviewed = await status.find({ github, context, sha: pull.head.sha, base: pull.base.sha });

    if (reviewed === null) {
      return null;
    }

    // A person takes the pull request from a clean review, and from one that says that the AI does not
    // review it. Its status of failure is told from the others by its text.
    if (reviewed.state === 'success' || (reviewed.state === 'failure' && reviewed.description.startsWith(texts.statusManual))) {
      await handoff({ github, context, core, env, pull });
    }

    return 'this revision is already reviewed, or its review is running';
  }

  const pulls = await github.paginate(github.rest.pulls.list, {
    owner, repo, state: 'open', head: `${owner}:${run.head_branch}`, per_page: 100,
  });

  if (pulls.length === 0) {
    core.info(`The branch ${run.head_branch} has no open pull request: nothing is reviewed.`);
  }

  for (const pull of pulls) {
    const reason = await reasonToWait(pull);

    if (reason !== null) {
      core.info(`Pull request ${pull.number} is not reviewed now: ${reason}.`);

      continue;
    }

    // From here the revision counts as reviewed: another run does not review it again.
    await status.set({ github, context, sha: pull.head.sha, base: pull.base.sha, state: 'pending', text: texts.statusRunning });

    core.info(`Pull request ${pull.number} is reviewed.`);
    core.setOutput('number', String(pull.number));
    core.setOutput('head', pull.head.sha);
    core.setOutput('base', pull.base.sha);

    // One review for each run. Another pull request of the same branch is reviewed by its own run.
    return;
  }
};

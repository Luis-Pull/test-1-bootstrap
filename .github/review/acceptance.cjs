'use strict';

// Accepts the result of the review of a pull request, for an admin of the
// repository: the status of the review of its head commit passes. The ruleset
// of the main branch requires that status, and nobody bypasses it: this is how
// an admin answers a review that is wrong, a review that did not complete, and
// a pull request that the AI does not review.
//
// The admin accepts with a comment of the pull request that says only the
// command. They accept what the page showed them: a commit that came after the
// comment is not accepted.

const language = require('./language.cjs');
const status = require('./status.cjs');

const COMMAND = '/accept';

module.exports = async function acceptance({ github, context, core, env }) {
  const { owner, repo } = context.repo;
  const { comment, issue } = context.payload;

  // The spaces and the line breaks that a comment can have after the command are not more words. The
  // workflow starts this script for the same comments, and for the ones that say more after them.
  if (!issue.pull_request || (comment.body ?? '').replace(/[ \r\n]+$/, '') !== COMMAND) {
    core.info(`The comment is not the command ${COMMAND} alone, in a pull request: nothing is accepted.`);

    return;
  }

  const texts = language(env.REVIEW_LANGUAGE);
  const admin = comment.user.login;

  /** Says in the pull request why nothing is accepted. */
  async function refuse(reason, text) {
    core.info(`Nothing is accepted: ${reason}.`);
    await github.rest.issues.createComment({ owner, repo, issue_number: issue.number, body: text });
  }

  const { permission } = (await github.rest.repos.getCollaboratorPermissionLevel({ owner, repo, username: admin })).data;

  if (permission !== 'admin') {
    await refuse(`${admin} is not an admin of the repository`, texts.acceptanceOnlyAdmin);

    return;
  }

  const pull = (await github.rest.pulls.get({ owner, repo, pull_number: issue.number })).data;

  if (pull.state !== 'open') {
    core.info('The pull request is not open: nothing is accepted.');

    return;
  }

  const sha = pull.head.sha;

  // GitHub starts the checks of a commit when it is pushed: a commit without a check that started
  // before the comment was pushed after it, and the admin did not see it.
  const commented = Date.parse(comment.created_at);
  const checks = await github.paginate(github.rest.checks.listForRef, { owner, repo, ref: sha, filter: 'all', per_page: 100 });

  if (!checks.some((check) => Date.parse(check.started_at) <= commented)) {
    await refuse('the head commit has no check that started before the comment', texts.acceptanceChanged);

    return;
  }

  // The status that the page shows: the last one of the commit, for any base.
  const shown = await status.find({ github, context, sha });

  if (shown?.state === 'success') {
    core.info('The status of the review already passes: nothing is accepted.');

    return;
  }

  // The result of a review that runs would replace the acceptance.
  if (shown?.state === 'pending') {
    await refuse('the review of the head commit is running', texts.acceptanceRunning);

    return;
  }

  // With the base of the revision, so that the gate counts it as reviewed.
  await status.set({ github, context, sha, base: pull.base.sha, state: 'success', text: `${texts.statusAccepted} ${admin}.` });
  await github.rest.reactions.createForIssueComment({ owner, repo, comment_id: comment.id, content: '+1' });
  core.info(`${admin} accepted the result of the review of pull request ${pull.number}, for the commit ${sha}.`);
};

module.exports.COMMAND = COMMAND;

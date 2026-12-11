'use strict';

// Hands a pull request over to the person who reviews after the AI: it
// requests their review, once for each revision. The request of review is the
// only notification that the person receives: no comment mentions them.
//
// The caller hands over only a pull request that is ready for a person: its
// review of the AI is clean, and its required checks pass.

/** Requests the review of the person of the variable, when it is not requested or given yet. */
module.exports = async function handoff({ github, context, core, env, pull }) {
  const { owner, repo } = context.repo;
  const reviewer = (env.REVIEW_HUMAN ?? '').trim().replace(/^@/, '');
  const isReviewer = (user) => user?.login.toLowerCase() === reviewer.toLowerCase();

  // Without a person, nobody is notified. GitHub does not let the author of a pull request review it,
  // and it already notifies them of the comment of the review.
  if (reviewer === '' || isReviewer(pull.user)) {
    return;
  }

  const requested = (await github.rest.pulls.listRequestedReviewers({ owner, repo, pull_number: pull.number })).data;

  if (requested.users.some(isReviewer)) {
    return;
  }

  const reviews = await github.paginate(github.rest.pulls.listReviews, { owner, repo, pull_number: pull.number, per_page: 100 });

  if (reviews.some((review) => isReviewer(review.user) && review.commit_id === pull.head.sha && review.state !== 'DISMISSED')) {
    return;
  }

  await github.rest.pulls.requestReviewers({ owner, repo, pull_number: pull.number, reviewers: [reviewer] });
  core.info(`Pull request ${pull.number} is handed over to ${reviewer}.`);
};

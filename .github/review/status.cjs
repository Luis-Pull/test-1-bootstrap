'use strict';

// The status of the review on the head commit of a pull request: what the
// page of the pull request shows of the review, and what tells a later run
// that the revision is already reviewed.

const CONTEXT = 'Pull request review';

// Who sets the status: the token of the workflows. A status with the same
// name that a person sets through the API, with their own token, does not
// count: it would make a revision pass as reviewed without a review.
const AUTHOR = 'github-actions[bot]';

// The description ends with the base commit of the review: a pull request
// whose base branch changes is another revision, with the same head commit.
const short = (sha) => sha.slice(0, 7);

/** Sets the status of the review of a revision. The state is pending, success or failure. */
async function set({ github, context, sha, base, state, text }) {
  const { owner, repo } = context.repo;

  await github.rest.repos.createCommitStatus({
    owner, repo, sha, state, context: CONTEXT,
    description: `${text} (base ${short(base)})`,
    target_url: `${context.serverUrl}/${owner}/${repo}/actions/runs/${context.runId}`,
  });
}

/** Whether the run that set a status, the one that the status links to, has ended. */
async function hasEnded({ github, context, status }) {
  const { owner, repo } = context.repo;
  const id = Number(/\/actions\/runs\/(\d+)$/.exec(status.target_url ?? '')?.[1]);

  if (!Number.isInteger(id)) {
    return true;
  }

  try {
    return (await github.rest.actions.getWorkflowRun({ owner, repo, run_id: id })).data.status === 'completed';
  } catch (error) {
    if (error.status === 404) {
      return true;
    }

    throw error;
  }
}

/**
 * The status of the review of the revision: its state, which is pending,
 * success or failure, and its description. Null without one. Without a base,
 * the last status of the review of the commit, which is the one that the page
 * of the pull request shows.
 */
async function find({ github, context, sha, base }) {
  const { owner, repo } = context.repo;
  const statuses = await github.paginate(github.rest.repos.listCommitStatusesForRef, { owner, repo, ref: sha, per_page: 100 });

  // GitHub lists the newest status first.
  const latest = statuses.find((status) => status.context === CONTEXT && status.creator?.login === AUTHOR
    && (base === undefined || status.description?.endsWith(`(base ${short(base)})`)));

  if (!latest) {
    return null;
  }

  // A pending status whose run has ended: the run was cancelled, or it failed before it could write its
  // result, and nothing else would review the revision.
  if (latest.state === 'pending' && await hasEnded({ github, context, status: latest })) {
    return null;
  }

  return { state: latest.state, description: latest.description };
}

module.exports = { CONTEXT, set, find };

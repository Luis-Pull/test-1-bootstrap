'use strict';

// The language of a review: its name, for the model, and the fixed texts of
// the comment and of the status of the pull request. To add a language, copy
// this file with the code of the language as its name, and translate the
// values.
module.exports = {
  name: 'English',
  title: 'Pull request review',
  commit: 'Commit',
  notCompleted: 'The review of this commit did not complete. It is not ready for a human review.',
  analysisFailed: 'The AI review did not complete. The job "Analysis" of this run shows the reason.',
  invalidReview: 'The review is missing, is not valid or belongs to another revision.',
  needsContext: 'The AI needs more context to complete the review.',
  handoffFailed: 'The handoff to the reviewer failed.',
  noFindings: 'No findings in this review.',
  lowOnly: 'No blocking findings. The findings of low severity are informative:',
  manual: 'The AI does not review this pull request: it needs the review of a person.',
  omitted: 'The AI did not review these files. They are left to the person who reviews:',
  omissions: {
    lock: 'lock file of a package manager',
    binary: 'binary file',
    large: 'larger than 200 KB',
    link: 'symbolic link or submodule',
  },
  truncated: 'The review is too long for a comment: the rest of it is not shown.',
  statusRunning: 'The AI review is running.',
  statusClean: 'No blocking findings.',
  statusFindings: 'The review has findings to solve.',
  statusNotCompleted: 'The review did not complete.',
  statusManual: 'Needs the review of a person.',
  statusAccepted: 'Accepted by',
  acceptance: 'The pull request cannot be merged with this result. An admin of the repository can accept it with a comment that says only `/accept`.',
  acceptanceOnlyAdmin: 'Only an admin of the repository accepts the result of the review.',
  acceptanceChanged: 'The last commit of the pull request is newer than the comment, or its checks have not started: it is not accepted. Look at it, and comment again.',
  acceptanceRunning: 'The review of this commit is running: wait for its result, and comment again.',
  severities: { critical: 'critical', high: 'high', medium: 'medium', low: 'low' },
};

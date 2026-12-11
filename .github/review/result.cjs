'use strict';

// Publishes the result of the review: a new comment of the pull request for
// each review, so that the conversation shows the reviews in their order, after
// the commits that they review, and the status of the head commit. When the review is
// clean, it hands the pull request over to a person: it requests their review.
// This job never sees the API key, and it treats the text of the model as
// untrusted.

const language = require('./language.cjs');
const handoff = require('./handoff.cjs');
const reasonOfChecks = require('./checks.cjs');
const status = require('./status.cjs');

const MARKER = '<!-- pull-request-review-status -->';
const SEVERITIES = ['critical', 'high', 'medium', 'low'];

// GitHub rejects a comment of more than 65,536 characters.
const LIMIT = 60000;

/** The text, cut at the end of a line when it is too long for a comment, with a note that says so. */
function fit(text, note) {
  if (text.length <= LIMIT) {
    return text;
  }

  const cut = text.slice(0, LIMIT);
  const end = cut.lastIndexOf('\n');

  // A cut inside a line can leave half of a character of two units.
  return `${(end > 0 ? cut.slice(0, end) : cut).trimEnd().replace(/[\uD800-\uDBFF]$/, '')}\n\n${note}`;
}

/**
 * One line of text that GitHub renders as plain text: no HTML and no Markdown,
 * and none of the links that GitHub makes by itself. A zero-width space breaks
 * the mentions (@user), the references (#1, GH-1, and the keys of an autolink
 * of the repository that end with a hyphen, like JIRA-1), the commits (a
 * hexadecimal SHA) and the addresses.
 */
function plain(text) {
  return String(text)
    .replace(/[\r\n]+/g, ' ')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/[@#]/g, '$&​')
    .replace(/([A-Za-z0-9])-(?=\d)/g, '$1-​')
    .replace(/\b[0-9a-f]{7,40}\b/gi, (sha) => `${sha.slice(0, 4)}​${sha.slice(4)}`)
    .replace(/[\\`*_{}[\]()!|~]/g, '\\$&')
    .replace(/:\/\//g, ':​//')
    .replace(/www\./gi, 'www​.');
}

function isReview(result, head, base) {
  return result !== null && typeof result === 'object'
    && typeof result.complete === 'boolean'
    && result.head_sha === head && result.base_sha === base
    && typeof result.summary === 'string'
    && Array.isArray(result.findings)
    && result.findings.every((finding) => finding !== null && typeof finding === 'object'
      && typeof finding.file === 'string'
      && Number.isInteger(finding.line) && finding.line >= 1
      && SEVERITIES.includes(finding.severity)
      && typeof finding.description === 'string')
    // The files that the analysis did not send to the model, with the code of the reason of each one.
    && (result.omitted === undefined || (Array.isArray(result.omitted)
      && result.omitted.every((one) => one !== null && typeof one === 'object'
        && typeof one.file === 'string' && typeof one.reason === 'string')));
}

module.exports = async function publishResult({ github, context, core, env }) {
  const { owner, repo } = context.repo;
  const number = Number(env.PULL_NUMBER);
  const head = env.EXPECTED_HEAD;
  const base = env.EXPECTED_BASE;

  // The fixed texts of the comment and of the status. The messages of the log of the run stay in English.
  const texts = language(env.REVIEW_LANGUAGE);

  const pull = async () => (await github.rest.pulls.get({ owner, repo, pull_number: number })).data;
  const isCurrent = (candidate) => candidate.state === 'open' && candidate.head.sha === head && candidate.base.sha === base;

  const first = await pull();

  if (first.state !== 'open') {
    core.setFailed('The pull request was closed or merged during the review: nothing is published.');

    return;
  }

  if (!isCurrent(first)) {
    core.setFailed('The pull request changed during the review. A new run reviews it.');

    return;
  }

  /** Writes the status that the page of the pull request shows, and the comment of the review. */
  async function publish(text, state, shown) {
    // The ruleset of the main branch requires the status: a result that fails says how an admin accepts it.
    const body = fit(`${MARKER}\n## ${texts.title}\n\n${texts.commit}: ${head}\n\n${text}`, texts.truncated)
      + (state === 'failure' ? `\n\n${texts.acceptance}` : '');

    // The status first: it closes the pending one of the gate. Without it, the revision would count as one
    // whose review still runs, and nothing would review it again.
    await status.set({ github, context, sha: head, base, state, text: shown });

    try {
      await github.rest.issues.createComment({ owner, repo, issue_number: number, body });
    } catch (error) {
      // Nobody can read the review: the status must not say that it is clean.
      await status.set({ github, context, sha: head, base, state: 'failure', text: texts.statusNotCompleted });

      throw error;
    }
  }

  // Fails the run with a message for its log, and says why in the comment.
  async function fail(message, shown) {
    await publish(`${texts.notCompleted}\n\n${plain(shown)}`, 'failure', texts.statusNotCompleted);
    core.setFailed(message);
  }

  /**
   * Publishes a result that a person can take from here, and hands the pull request over to them:
   * it requests their review.
   */
  async function publishAndHandOver(report, state, shown) {
    const latest = await pull();

    if (!isCurrent(latest)) {
      core.setFailed('The pull request changed before the handoff. A new run reviews it.');

      return;
    }

    // The handoff waits when the pull request stopped being ready during the review, like after an edit
    // of the title: the gate hands it over when its checks pass again.
    const reason = latest.draft ? 'it is a draft' : await reasonOfChecks({ github, context, sha: head });

    if (reason !== null) {
      core.info(`The pull request is not handed over now: ${reason}.`);
      await publish(report, state, shown);

      return;
    }

    try {
      await handoff({ github, context, core, env, pull: latest });
    } catch (error) {
      // The result stands: only its handoff failed, and the comment says it.
      await publish(`${report}\n\n${texts.handoffFailed} ${plain(error.message)}`, state, shown);
      core.setFailed(`The handoff failed: ${error.message}`);

      return;
    }

    await publish(report, state, shown);
  }

  // Why the analysis stopped, in its own words: the key is never part of it.
  const stopped = Buffer.from(env.ANALYSIS_REASON ?? '', 'base64').toString('utf8').trim();

  // The AI does not review this pull request, like one that is too large or one that changes only
  // binary files: a person does.
  if (env.ANALYSIS_JOB === 'success' && env.ANALYSIS_CONCLUSION === 'manual') {
    await publishAndHandOver(`${texts.manual}\n\n${plain(stopped)}`, 'failure', texts.statusManual);

    return;
  }

  if (env.ANALYSIS_JOB !== 'success' || env.ANALYSIS_CONCLUSION !== 'success') {
    await fail('The AI review did not complete. The job "Analysis" of this run shows the reason.', `${texts.analysisFailed} ${stopped}`.trim());

    return;
  }

  let result;

  try {
    // The analysis passes the review in base64.
    result = JSON.parse(Buffer.from(env.ANALYSIS_REVIEW ?? '', 'base64').toString('utf8'));
  } catch {
    result = null;
  }

  if (!isReview(result, head, base)) {
    await fail('The review is missing, is not valid or belongs to another revision.', texts.invalidReview);

    return;
  }

  if (!result.complete) {
    // The log of the run stays in English: the summary of the model goes to the comment.
    await fail('The AI could not complete the review. The comment of the pull request says why.', result.summary || texts.needsContext);

    return;
  }

  // The findings of low severity inform: they do not stop the handoff.
  const clean = result.findings.every((finding) => finding.severity === 'low');
  const lines = result.findings.map((finding) => `- **${texts.severities[finding.severity]}** ${plain(finding.file)}:${finding.line} - ${plain(finding.description)}`);
  let findings = texts.noFindings;

  if (result.findings.length > 0) {
    findings = (clean ? `${texts.lowOnly}\n\n` : '') + lines.join('\n\n');
  }

  // The model did not receive these files: the person who reviews knows which ones are left to them.
  const left = result.omitted ?? [];
  const omitted = left.length === 0 ? '' : `\n\n${texts.omitted}\n\n${left
    .map((one) => `- ${plain(one.file)} - ${texts.omissions[one.reason] ?? plain(one.reason)}`).join('\n')}`;

  const report = `${plain(result.summary)}\n\n${findings}${omitted}`;

  if (!clean) {
    await publish(report, 'failure', texts.statusFindings);
    core.setFailed('The AI review has findings to solve.');

    return;
  }

  await publishAndHandOver(report, 'success', texts.statusClean);
};

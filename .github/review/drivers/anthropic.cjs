'use strict';

// Driver of Anthropic for the review of pull requests: it calls the Messages
// API directly. Everything that is specific to the provider lives here.
//
// A driver exports:
//   provider            Name of the provider, for the messages.
//   defaultModel        Model that is used when the repository chooses none.
//   defaultRates        Price of the default model, in USD per million tokens.
//   countInputTokens()  Number of input tokens of a request, before it is paid.
//   complete()          One request that answers with JSON of the given schema.

const https = require('node:https');

const ENDPOINT = 'https://api.anthropic.com/v1/';
const VERSION = '2023-06-01';

// A review can take minutes: the request has no deadline of five minutes.
const TIMEOUT_MILLISECONDS = 720000;

/** Sends one request and resolves with the status and the body of the answer. */
function send(endpoint, key, body) {
  return new Promise((resolve, reject) => {
    const request = https.request(ENDPOINT + endpoint, {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': VERSION, 'content-type': 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MILLISECONDS),
    }, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('error', reject);
      response.on('end', () => {
        let data = null;

        // A failure can come without JSON, like the page of a proxy: its status is the reason.
        try {
          data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        } catch {
          data = null;
        }

        resolve({ status: response.statusCode, statusText: response.statusMessage, data });
      });
    });

    request.on('error', reject);
    request.end(JSON.stringify(body));
  });
}

// A failure that passes: the provider is overloaded or limits the requests, or
// the connection did not open. Nothing was answered, so nothing was paid, and
// the same request is sent again. A request that ran out of time is not one:
// the provider may have answered it.
const TRANSIENT_STATUSES = [408, 429, 500, 502, 503, 504, 529];
const TRANSIENT_ERRORS = ['ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN', 'EPIPE'];

// The waits before the second and the third attempts.
const WAITS_MILLISECONDS = [10000, 30000];

/** The body of a successful answer. A failure carries the reason, never the key. */
async function call(driver, endpoint, key, body) {
  let response;

  for (let attempt = 0; ; attempt += 1) {
    const last = attempt === WAITS_MILLISECONDS.length;

    try {
      response = await driver.transport(endpoint, key, body);
    } catch (error) {
      if (last || !TRANSIENT_ERRORS.includes(error.code)) {
        throw error;
      }

      response = null;
    }

    if (response !== null && (last || !TRANSIENT_STATUSES.includes(response.status))) {
      break;
    }

    await driver.wait(WAITS_MILLISECONDS[attempt]);
  }

  if (response.status < 200 || response.status >= 300) {
    const reason = String(response.data?.error?.message || response.statusText || 'no reason given')
      .replaceAll(key, '[REDACTED]')
      .replace(/[\r\n]+/g, ' ');

    throw new Error(`Anthropic API ${response.status}: ${reason.slice(0, 1000)}`);
  }

  if (response.data === null || typeof response.data !== 'object') {
    throw new Error('The answer of the Anthropic API is not JSON.');
  }

  return response.data;
}

module.exports = {
  provider: 'Anthropic',
  defaultModel: 'claude-fable-5-2',
  defaultRates: { input: 8, output: 40 },

  // Replaced in the tests, so that they never reach the network and never wait.
  transport: send,
  wait: (milliseconds) => new Promise((resolve) => { setTimeout(resolve, milliseconds); }),

  async countInputTokens({ key, model, system, user }) {
    const data = await call(this, 'messages/count_tokens', key, {
      model, system, messages: [{ role: 'user', content: user }],
    });

    if (!Number.isFinite(data.input_tokens)) {
      throw new Error('The Anthropic API gave no number of input tokens.');
    }

    return data.input_tokens;
  },

  async complete({ key, model, system, user, schema, maxOutputTokens }) {
    const data = await call(this, 'messages', key, {
      model,
      max_tokens: maxOutputTokens,
      system,
      messages: [{ role: 'user', content: user }],
      output_config: { effort: 'medium', format: { type: 'json_schema', schema } },
    });

    return {
      // Any other stop reason, like max_tokens or refusal, is an answer that is not complete.
      finished: data.stop_reason === 'end_turn',
      stopReason: String(data.stop_reason),
      text: (Array.isArray(data.content) ? data.content : [])
        .filter((block) => block.type === 'text')
        .map((block) => block.text)
        .join(''),
      inputTokens: data.usage?.input_tokens ?? 0,
      outputTokens: data.usage?.output_tokens ?? 0,
    };
  },
};

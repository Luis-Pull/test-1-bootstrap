'use strict';

const fs = require('node:fs');
const path = require('node:path');

const FOLDER = path.join(__dirname, 'languages');
const DEFAULT = 'en';

/** The language of the given code, or English without a code. Each file of the folder languages is a language. */
module.exports = function language(code) {
  const chosen = (code ?? '').trim().toLowerCase() || DEFAULT;
  const available = fs.readdirSync(FOLDER)
    .filter((file) => file.endsWith('.cjs'))
    .map((file) => file.slice(0, -4))
    .sort();

  if (!available.includes(chosen)) {
    throw new Error(`The variable AI_REVIEW_LANGUAGE is "${chosen.slice(0, 20)}", and the review has only these languages: ${available.join(', ')}.`);
  }

  return require(path.join(FOLDER, `${chosen}.cjs`));
};

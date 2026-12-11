'use strict';

// The driver of the AI provider that reviews the pull requests. It is the only
// place that names a provider. To use another one, add its file to the folder
// drivers, with the same exports, and point this line to it.
module.exports = require('./drivers/anthropic.cjs');

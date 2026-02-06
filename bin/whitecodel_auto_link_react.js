#!/usr/bin/env node

const { run } = require('../lib/index');

run().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});

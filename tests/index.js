const load = module.require.bind(module);

// Keep one explicit entry point for Node's test runner.
load("./issues.test");
load("./dates-seed.test");
load("./backup-exports.test");
load("./history-ids.test");
load("./workflow-regressions");
load("./storage-regressions");

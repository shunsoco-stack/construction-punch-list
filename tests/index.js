const load = module.require.bind(module);

// Node resolves the directory passed by the npm test script to this entry point.
load("./issues.test");
load("./dates-seed.test");
load("./backup-exports.test");
load("./history-ids.test");

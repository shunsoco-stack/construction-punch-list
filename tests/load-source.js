const load = module.require.bind(module);
const { registerHooks } = load("node:module");
const { readFileSync } = load("node:fs");
const { extname } = load("node:path");
const typescript = load("typescript");

function isSource(url) {
  return typeof url === "string" && url.startsWith("file:") && url.includes("/src/lib/");
}

// Use the existing TypeScript compiler without writing generated test modules.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (isSource(context.parentURL) && specifier.startsWith(".") && !extname(specifier)) {
      return nextResolve(specifier + ".ts", context);
    }

    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (!isSource(url) || !url.endsWith(".ts")) {
      return nextLoad(url, context);
    }

    const source = readFileSync(new URL(url), "utf8");
    const { outputText } = typescript.transpileModule(source, {
      compilerOptions: {
        module: typescript.ModuleKind.CommonJS,
        target: typescript.ScriptTarget.ES2022,
      },
    });

    return { format: "commonjs", source: outputText, shortCircuit: true };
  },
});

module.exports = (name) => load("../src/lib/" + name + ".ts");

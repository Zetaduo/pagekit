#!/usr/bin/env node
import { parseArgs } from "node:util";
import { discover, generate, ManifestError } from "./generate";

const HELP = `pagekit <command> [options]

Commands:
  generate   Discover component folders and write the typed registry
  validate   Validate manifests without writing anything

Options:
  --blocks <dir>   Component folders root (default: src/pagekit/blocks)
  --out <file>     Output file (default: src/pagekit/pagekit.generated.ts)
`;

async function main(): Promise<void> {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      blocks: { type: "string", default: "src/pagekit/blocks" },
      out: { type: "string", default: "src/pagekit/pagekit.generated.ts" },
      help: { type: "boolean", short: "h" },
    },
  });
  const cmd = positionals[0];
  if (values.help || !cmd) return void console.log(HELP);
  if (cmd === "generate") {
    const r = await generate({ blocksDir: values.blocks, outFile: values.out });
    console.log(`pagekit: generated ${r.length} component(s) → ${values.out}`);
  } else if (cmd === "validate") {
    const r = await discover({ blocksDir: values.blocks });
    console.log(`pagekit: ${r.length} manifest(s) valid`);
  } else {
    console.error(`Unknown command "${cmd}"\n\n${HELP}`);
    process.exitCode = 1;
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof ManifestError ? e.message : e);
  process.exitCode = 1;
});

// Release notes for the GitHub Release (reads .release/*.tgz; run after release:pack).
//   bun tooling/scripts/release-notes.ts <tag> [base-url]                  tarball install recipes (packages not on npm)
//   bun tooling/scripts/release-notes.ts <tag> --npm "<name@version> …"    published to npm: install line + the CHANGELOG
//                                                                          section of every listed package, tarballs as extras
// base-url defaults to https://github.com/$GITHUB_REPOSITORY/releases/download/<tag>.
import { Glob } from "bun";
import { basename } from "node:path";

const argv = process.argv.slice(2);
const npmAt = argv.indexOf("--npm");
const published = npmAt >= 0 ? (argv.splice(npmAt, 2)[1] ?? "").split(/\s+/).filter(Boolean) : null;
const tag = argv[0];
if (!tag) throw new Error('usage: release-notes.ts <tag> [base-url] [--npm "<name@version> …"]');
const repo = process.env.GITHUB_REPOSITORY ?? "Zetaduo/pagekit";
const base = argv[1] ?? `https://github.com/${repo}/releases/download/${tag}`;
const files = (await Array.fromAsync(new Glob(".release/*.tgz").scan())).map((f) => basename(f)).sort();
if (files.length === 0) throw new Error("no .release/*.tgz: run `bun run release:pack` first");
const url = (f: string) => `${base}/${f}`;
const name = (f: string) => f.replace(/-\d+\.\d+\.\d+.*\.tgz$/, "").replace(/^pagekitjs-/, "@pagekitjs/");

if (published) {
  // name@version → the "## version" section of packages/<dir>/CHANGELOG.md (written by changeset version).
  const dirs = new Map<string, string>();
  for await (const m of new Glob("packages/*/package.json").scan()) {
    const pkg = await Bun.file(m).json();
    dirs.set(pkg.name, m.replace(/[\\/]package\.json$/, ""));
  }
  const sections: string[] = [];
  for (const spec of published) {
    const at = spec.lastIndexOf("@");
    const [pkgName, version] = [spec.slice(0, at), spec.slice(at + 1)];
    const log = dirs.has(pkgName) ? await Bun.file(`${dirs.get(pkgName)}/CHANGELOG.md`).text().catch(() => "") : "";
    const body = log.split(/^## /m).find((s) => s.startsWith(`${version}\n`))?.slice(version.length).trim();
    sections.push(`## [${spec}](https://www.npmjs.com/package/${pkgName}/v/${version})\n\n${body || "_No changelog entry._"}`);
  }
  const prerelease = published.some((s) => s.slice(s.lastIndexOf("@") + 1).includes("-"));
  console.log(`pagekit ${tag}: published to npm from GitHub Actions (npm trusted publishing).

\`\`\`sh
npm i @pagekitjs/kit${prerelease ? "@" + (tag.split("-")[1]?.split(".")[0] ?? "next") : ""} @puckeditor/core@^0.23.0 react@^19 react-dom@^19
npm create pagekit@latest my-site
\`\`\`

${sections.join("\n\n")}

### Tarballs
The same packages as packed for npm (\`bun pm pack\`), for offline or vendored installs:
${files.map((f) => `- [\`${f}\`](${url(f)})`).join("\n")}`);
  process.exit(0);
}
// The scoped runtime packages that depend on each other (kit, cli and create-pagekit are optional extras).
const order = ["core", "render", "editor", "fields", "blocks", "persistence", "kit"];
const libs = order.map((n) => files.find((f) => name(f) === `@pagekitjs/${n}`)).filter((f): f is string => !!f);
const peers = "@puckeditor/core@^0.23.0 react@^19 react-dom@^19";
const overrides = (fmt: (f: string) => string) => JSON.stringify(Object.fromEntries(libs.map((f) => [name(f), fmt(f)])), null, 2);

console.log(`pagekit ${tag} as tarballs: npm packages aren't published yet.

**Install all the tarballs you need in one command.** The packed manifests depend on each other with plain ranges
(\`@pagekitjs/core: ^0.1.0\`), and npm/bun/pnpm can't resolve those from the registry yet, so every \`@pagekitjs/*\`
package that is needed (directly or as a dependency) must come from a tarball in the same install.

> The repository is private for now, so these URLs need a GitHub login. Without public access, download the files
> first (\`gh release download ${tag} -R ${repo} -D vendor/pagekit\`) and use \`file:vendor/pagekit/<file>\` instead of the URLs below.

### npm (one command)
\`\`\`sh
npm i ${libs.map(url).join(" \\\n  ")} \\
  ${peers}
\`\`\`
npm reuses the top-level tarball installs to satisfy the inner \`^0.1.0\` ranges. Keep them all in \`package.json\`.

### npm (package.json, npm 11; npm 9 rejects these overrides)
Add the tarballs as dependencies, and point the inner ranges at them with \`$\` references:
\`\`\`json
"dependencies": ${overrides(url).replace(/\n/g, "\n")},
"overrides": ${overrides((f) => "$" + name(f))}
\`\`\`

### bun / pnpm
These need overrides (bun: top-level \`"overrides"\`; pnpm: \`"pnpm": { "overrides": … }\`) with the same URLs, plus the
same \`dependencies\` as above:
\`\`\`json
"overrides": ${overrides(url)}
\`\`\`

### Files
${files.map((f) => `- [\`${f}\`](${url(f)})`).join("\n")}

\`create-pagekit\` and \`@pagekitjs/cli\` are included; the CLI also depends on \`@pagekitjs/core\` and \`@pagekitjs/persistence\`.`);

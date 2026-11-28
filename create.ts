#!/usr/bin/env bun
// `bun create cecile-module <folder>` (or `bunx create-cecile-module <folder>`):
// copies template/ into <folder> as a new module named after it, installs
// and makes the first commit.
//
// A folder `cecile-foo-bar` (or `foo-bar`) with the scope `@alice` and the
// GitHub account `alice` makes the package `@alice/cecile-foo-bar`, the
// processor `foo-bar` and the repository github.com/alice/cecile-foo-bar.
// The scope and the account come from --scope/--github, else CECILE_SCOPE/
// CECILE_GITHUB, else it asks; empty means none (an unscoped package, no
// `repository`).
import { $ } from 'bun'
import { cp, readdir, rename } from 'node:fs/promises'
import { basename, join, relative, resolve } from 'node:path'

// the names the template uses, replaced in package.json, src/ and README.md
const TEMPLATE = 'module-template'
const TEMPLATE_SCOPE = '@t4sty'
const TEMPLATE_OWNER = 't4sty-it'

const USAGE = `usage: bun create cecile-module <folder> [--scope=@me] [--github=me] [--no-install] [--no-git]
  e.g. bun create cecile-module cecile-clock-divider --scope=@alice --github=alice
  --scope and --github (or CECILE_SCOPE and CECILE_GITHUB) are asked for when missing;
  an empty one means none: an unscoped package, no repository`

const args = process.argv.slice(2)
const flags = new Set(args.filter(a => a.startsWith('--') && !a.includes('=')))
const options = Object.fromEntries(args.filter(a => a.startsWith('--') && a.includes('='))
  .map(a => [a.slice(2, a.indexOf('=')), a.slice(a.indexOf('=') + 1)]))
const target = args.find(a => !a.startsWith('--'))

if (!target || flags.has('--help')) {
  console.log(USAGE)
  process.exit(target ? 0 : 1)
}

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

const dest = resolve(target)
const short = basename(dest).toLowerCase().replace(/^cecile-/, '')
const repo = `cecile-${short}`

// the processor name is also the default #import alias: keep it simple
if (!/^[a-z][a-z0-9-]*$/.test(short) || short == TEMPLATE)
  fail(`"${basename(dest)}" isn't a usable module name: use lowercase letters, digits and dashes, e.g. cecile-clock-divider`)
if ((await readdir(dest).catch(() => [])).length > 0)
  fail(`${dest} already exists and isn't empty`)

// stdin's lines; not prompt(), which returns null for an empty answer as for
// a closed stdin, and an empty answer means none here
const lines = console[Symbol.asyncIterator]()

// from the flag, else the environment, else the user
async function setting(flag: string, env: string, question: string): Promise<string> {
  const given = options[flag] ?? process.env[env]
  if (given !== undefined) return given.trim()
  process.stdout.write(`${question}: `)
  const answer = await lines.next()
  if (answer.done) fail(`\nno answer to "${question}": pass --${flag}=… (or ${env}=…)\n\n${USAGE}`)
  return String(answer.value).trim()
}

const scopeName = await setting('scope', 'CECILE_SCOPE', 'npm scope, e.g. @alice (empty for none)')
const scope = scopeName && !scopeName.startsWith('@') ? `@${scopeName}` : scopeName
if (scope && !/^@[a-z0-9][a-z0-9._-]*$/.test(scope))
  fail(`"${scope}" isn't an npm scope, e.g. @alice`)

const owner = await setting('github', 'CECILE_GITHUB', 'GitHub account, e.g. alice (empty for none)')
if (owner && !/^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(owner))
  fail(`"${owner}" isn't a GitHub account name`)

// done asking: an open stdin would keep the process alive once it's done
await lines.return?.()

const pkg = scope ? `${scope}/${repo}` : repo

const template = join(import.meta.dir, 'template')
await cp(template, dest, {
  recursive: true,
  // left over from working on the template in place
  filter: src => !/^(node_modules|dist|bun\.lock)(\/|$)/.test(relative(template, src)),
})
// npm leaves .gitignore files out of packages
await rename(join(dest, '_gitignore'), join(dest, '.gitignore'))

const renamed = (text: string) => text
  .replaceAll(`${TEMPLATE_SCOPE}/cecile-${TEMPLATE}`, pkg)
  .replaceAll(`github.com/${TEMPLATE_OWNER}/cecile-${TEMPLATE}`, `github.com/${owner}/${repo}`)
  .replaceAll(`cecile-${TEMPLATE}`, repo)
  .replaceAll(TEMPLATE, short)

for (const path of ['package.json', 'README.md', 'src/processor.ts']) {
  const file = Bun.file(join(dest, path))
  let text = renamed(await file.text())
  // no account, no repository: the Libraries page then shows no stars
  if (path == 'package.json' && !owner) text = text.replace(/\n  "repository": \{[^}]*\},/, '')
  await Bun.write(file, text)
}

const where = relative(process.cwd(), dest) || '.'
console.log(`created ${pkg} in ${where}`)

if (!flags.has('--no-install')) {
  const install = await $`bun install`.cwd(dest).nothrow()
  if (install.exitCode != 0) console.error('bun install failed: run it again in the new folder')
}

if (!flags.has('--no-git')) {
  const git = await $`git init -q && git add -A && git commit -q -m ${`feat: ${short} module for Cécile, from create-cecile-module`}`
    .cwd(dest).nothrow().quiet()
  if (git.exitCode != 0) console.error(`git: couldn't make the first commit (${git.stderr.toString().trim()})`)
}

console.log(`
next:
  cd ${where}
  - package.json: the description, keywords, category and the params (inlets and outlets)
  - src/module.ts: the module's logic, and its tests
  - src/processor.ts: read the inputs and params, write the outputs
  - README.md: what it does, an example patch, the inlets and outlets
  bun run dev    # serves it to Cécile on localhost
  bun test`)

#!/usr/bin/env bun
// `bun create cecile-module <folder>` (or `bunx create-cecile-module <folder>`):
// copies template/ into <folder> as a new module named after it, installs
// and makes the first commit.
//
// A folder `cecile-foo-bar` (or `foo-bar`) makes the package
// `@t4sty/cecile-foo-bar`, the processor `foo-bar` and the repository
// github.com/t4sty-it/cecile-foo-bar. CECILE_SCOPE and CECILE_GITHUB change
// the scope and the GitHub owner.
import { $ } from 'bun'
import { cp, readdir, rename } from 'node:fs/promises'
import { basename, join, relative, resolve } from 'node:path'

// the names the template uses, replaced in package.json, src/ and README.md
const TEMPLATE = 'module-template'
const TEMPLATE_SCOPE = '@t4sty'
const TEMPLATE_OWNER = 't4sty-it'

const args = process.argv.slice(2)
const flags = new Set(args.filter(a => a.startsWith('--')))
const target = args.find(a => !a.startsWith('--'))

if (!target || flags.has('--help')) {
  console.log('usage: bun create cecile-module <folder> [--no-install] [--no-git]\n' +
    '  e.g. bun create cecile-module cecile-clock-divider')
  process.exit(target ? 0 : 1)
}

const scope = process.env.CECILE_SCOPE ?? TEMPLATE_SCOPE
const owner = process.env.CECILE_GITHUB ?? TEMPLATE_OWNER
const dest = resolve(target)
const short = basename(dest).toLowerCase().replace(/^cecile-/, '')
const repo = `cecile-${short}`
const pkg = `${scope}/${repo}`

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

// the processor name is also the default #import alias: keep it simple
if (!/^[a-z][a-z0-9-]*$/.test(short) || short == TEMPLATE)
  fail(`"${basename(dest)}" isn't a usable module name: use lowercase letters, digits and dashes, e.g. cecile-clock-divider`)
if (!/^@[a-z0-9][a-z0-9._-]*$/.test(scope))
  fail(`CECILE_SCOPE "${scope}" isn't an npm scope, e.g. @me`)
if ((await readdir(dest).catch(() => [])).length > 0)
  fail(`${dest} already exists and isn't empty`)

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
  await Bun.write(file, renamed(await file.text()))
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

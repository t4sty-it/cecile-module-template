import { afterAll, beforeAll, expect, test } from 'bun:test'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Creates a module the way `bun create cecile-module` does, then checks it's
// renamed throughout and that it installs, typechecks and passes its tests.

let tmp = ''
const create = (folder: string, env: Record<string, string> = {}) =>
  Bun.$`bun ${join(import.meta.dir, 'create.ts')} ${folder} --no-git`
    .cwd(tmp).env({ ...process.env, ...env }).nothrow().quiet()

beforeAll(async () => { tmp = await mkdtemp(join(tmpdir(), 'create-cecile-module-')) })
afterAll(() => rm(tmp, { recursive: true, force: true }))

test('creates a module named after its folder, that builds and passes its tests', async () => {
  const created = await create('cecile-foo-bar')
  expect(created.exitCode).toBe(0)
  const dir = join(tmp, 'cecile-foo-bar')

  const pkg = await Bun.file(join(dir, 'package.json')).json()
  expect(pkg.name).toBe('@t4sty/cecile-foo-bar')
  expect(pkg.repository.url).toBe('git+https://github.com/t4sty-it/cecile-foo-bar.git')
  expect(pkg.cecile.processor).toBe('foo-bar')
  expect(await Bun.file(join(dir, 'src/processor.ts')).text()).toContain(`registerProcessor('foo-bar'`)
  expect(await Bun.file(join(dir, 'README.md')).text()).toContain('#import @t4sty/cecile-foo-bar as foo-bar')

  const files = await readdir(dir, { recursive: true })
  expect(files).toContain('.gitignore')
  expect(files).not.toContain('_gitignore')
  // no CI: a workflow would run on the author's repository without them asking
  expect(files.some(f => f.startsWith('.github'))).toBe(false)
  for (const file of files.filter(f => !f.startsWith('node_modules') && !f.endsWith('bun.lock'))) {
    const path = join(dir, file)
    if ((await Bun.file(path).exists())) expect(await Bun.file(path).text()).not.toContain('module-template')
  }

  expect((await Bun.$`bun run typecheck`.cwd(dir).nothrow().quiet()).exitCode).toBe(0)
  const tests = await Bun.$`bun test`.cwd(dir).nothrow().quiet()
  expect(tests.exitCode, tests.stderr.toString()).toBe(0)
}, 60_000)

test('takes the scope and GitHub owner from the environment', async () => {
  expect((await create('lfo', { CECILE_SCOPE: '@me', CECILE_GITHUB: 'me' })).exitCode).toBe(0)
  const pkg = await Bun.file(join(tmp, 'lfo/package.json')).json()
  expect(pkg.name).toBe('@me/cecile-lfo')
  expect(pkg.repository.url).toBe('git+https://github.com/me/cecile-lfo.git')
  expect(pkg.cecile.processor).toBe('lfo')
}, 60_000)

test('refuses names that make no processor name, and non-empty folders', async () => {
  for (const name of ['Cecile-', '1-up', 'foo_bar', 'cecile-module-template'])
    expect((await create(name)).exitCode).toBe(1)
  expect((await create('cecile-foo-bar')).exitCode).toBe(1)
})

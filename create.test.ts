import { afterAll, beforeAll, expect, test } from 'bun:test'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Creates a module the way `bun create cecile-module` does, then checks it's
// renamed throughout and that it installs, typechecks and passes its tests.

let tmp = ''

// `answers` are typed at the prompts; without them stdin is closed, so there's
// no one to ask
async function create(args: string[], { env = {}, answers }: { env?: Record<string, string>, answers?: string } = {}) {
  const { CECILE_SCOPE: _scope, CECILE_GITHUB: _github, ...clean } = process.env
  const proc = Bun.spawn(['bun', join(import.meta.dir, 'create.ts'), ...args, '--no-git'], {
    cwd: tmp,
    env: { ...clean, ...env },
    stdin: answers === undefined ? 'ignore' : new Blob([answers]),
    stdout: 'pipe',
    stderr: 'pipe',
  })
  const [exitCode, stderr] = await Promise.all([proc.exited, new Response(proc.stderr).text()])
  return { exitCode, stderr }
}

const manifest = (folder: string) => Bun.file(join(tmp, folder, 'package.json')).json()

beforeAll(async () => { tmp = await mkdtemp(join(tmpdir(), 'create-cecile-module-')) })
afterAll(() => rm(tmp, { recursive: true, force: true }))

test('creates a module named after its folder, that builds and passes its tests', async () => {
  expect((await create(['cecile-foo-bar', '--scope=@alice', '--github=alice'])).exitCode).toBe(0)
  const dir = join(tmp, 'cecile-foo-bar')

  const pkg = await manifest('cecile-foo-bar')
  expect(pkg.name).toBe('@alice/cecile-foo-bar')
  expect(pkg.repository.url).toBe('git+https://github.com/alice/cecile-foo-bar.git')
  expect(pkg.cecile.processor).toBe('foo-bar')
  expect(await Bun.file(join(dir, 'src/processor.ts')).text()).toContain(`registerProcessor('foo-bar'`)
  expect(await Bun.file(join(dir, 'README.md')).text()).toContain('#import @alice/cecile-foo-bar as foo-bar')

  const files = await readdir(dir, { recursive: true })
  expect(files).toContain('.gitignore')
  expect(files).not.toContain('_gitignore')
  // no CI: a workflow would run on the author's repository without them asking
  expect(files.some(f => f.startsWith('.github'))).toBe(false)
  for (const file of files.filter(f => !f.startsWith('node_modules') && !f.endsWith('bun.lock'))) {
    const path = join(dir, file)
    if (!(await Bun.file(path).exists())) continue
    const text = await Bun.file(path).text()
    expect(text).not.toContain('module-template')
    expect(text).not.toContain('t4sty')
  }

  expect((await Bun.$`bun run typecheck`.cwd(dir).nothrow().quiet()).exitCode).toBe(0)
  const tests = await Bun.$`bun test`.cwd(dir).nothrow().quiet()
  expect(tests.exitCode, tests.stderr.toString()).toBe(0)
}, 60_000)

test('takes the scope and the GitHub account from the environment, adding the @', async () => {
  expect((await create(['lfo', '--no-install'], { env: { CECILE_SCOPE: 'me', CECILE_GITHUB: 'me' } })).exitCode).toBe(0)
  const pkg = await manifest('lfo')
  expect(pkg.name).toBe('@me/cecile-lfo')
  expect(pkg.repository.url).toBe('git+https://github.com/me/cecile-lfo.git')
  expect(pkg.cecile.processor).toBe('lfo')
})

test('asks for the scope and the GitHub account when not given', async () => {
  expect((await create(['cecile-asked', '--no-install'], { answers: '@bob\nbob-music\n' })).exitCode).toBe(0)
  const pkg = await manifest('cecile-asked')
  expect(pkg.name).toBe('@bob/cecile-asked')
  expect(pkg.repository.url).toBe('git+https://github.com/bob-music/cecile-asked.git')
})

test('an empty answer means no scope, or no repository', async () => {
  expect((await create(['cecile-plain', '--no-install'], { answers: '\n\n' })).exitCode).toBe(0)
  const pkg = await manifest('cecile-plain')
  expect(pkg.name).toBe('cecile-plain')
  expect(pkg.repository).toBeUndefined()
})

test('says what to pass when there is no one to ask', async () => {
  const { exitCode, stderr } = await create(['cecile-unasked', '--no-install'])
  expect(exitCode).toBe(1)
  expect(stderr).toContain('--scope=')
  expect(await readdir(join(tmp, 'cecile-unasked')).catch(() => null)).toBeNull()
})

test('refuses bad scopes and GitHub accounts', async () => {
  for (const flags of [['--scope=@Bad Scope', '--github=a'], ['--scope=@a', '--github=-bad-'], ['--scope=@a', '--github=a/b']])
    expect((await create(['cecile-bad', '--no-install', ...flags])).exitCode).toBe(1)
})

test('refuses names that make no processor name, and non-empty folders', async () => {
  for (const name of ['Cecile-', '1-up', 'foo_bar', 'cecile-module-template'])
    expect((await create([name, '--scope=@a', '--github=a'])).exitCode).toBe(1)
  expect((await create(['cecile-foo-bar', '--scope=@a', '--github=a'])).exitCode).toBe(1)
})

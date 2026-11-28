# create-cecile-module

Creates a Cécile module: an AudioWorklet processor built with Bun, with a dev server that
serves it to Cécile on localhost, and tests that run the built bundle the way Cécile does.

```
bun create cecile-module cecile-foo-bar
```

(or `bunx create-cecile-module cecile-foo-bar`, `npm init cecile-module cecile-foo-bar`)

It asks for your npm scope and GitHub account. Pass them as `--scope=@alice --github=alice`
(or `CECILE_SCOPE` and `CECILE_GITHUB`) to skip the questions; it can only ask from a
terminal, so give them that way in a script. Leave either one empty for none: an unscoped
package, or no `repository`.

The folder name is the module name. With `cecile-foo-bar` (or `foo-bar`), scope `@alice`
and account `alice`:

- the package is `@alice/cecile-foo-bar`;
- the processor is `foo-bar`, which is also the alias `bun run dev` prints for `#import`;
- the repository is `github.com/alice/cecile-foo-bar`.

It then installs and makes the first commit; `--no-install` and `--no-git` skip those.

The new module is a working example, `scale` (`input * amount + offset`). To make it
yours:

1. In `package.json`, write the `description`, the `keywords`, the `category` and the
   `params`: the inlets and outlets Cécile shows, in the order `process` gets them.
2. Replace `src/module.ts` with the module's logic, and its tests.
3. Update `src/processor.ts` to read the inputs and params and write the outputs, and add
   the module's own tests at the end of `src/processor.test.ts` (the generic ones above
   them read the manifest and work as they are).
4. Rewrite `README.md`: what the module does, an example patch, its inlets and outlets.
5. Publish with `npm publish`, which typechecks, tests and builds first.

The new module comes with no CI: a GitHub Actions workflow runs on the repository it's
pushed to, so adding one is left to the module's author.

## Working on the template

`template/` is the module every new one starts from, named `module-template`: `create.ts`
copies it and replaces `@t4sty/cecile-module-template`, `cecile-module-template` and
`module-template` with the new names in `package.json`, `README.md` and
`src/processor.ts`. Its `.gitignore` is `_gitignore`, because npm leaves `.gitignore`
files out of packages.

```
bun install
bun run typecheck   # create.ts, and the template
bun run test        # creates a module in a temp folder, then typechecks and tests it
```

To try the template's code in place: `cd template && bun install && bun test` (or
`bun run dev`).

To publish `create-cecile-module`, push a tag `v<version>` matching `package.json`:
`.github/workflows/publish.yml` publishes it through npm trusted publishing. That workflow
belongs to this repository only; `template/` has none.

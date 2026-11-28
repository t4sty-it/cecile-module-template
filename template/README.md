# module-template

A Cécile module: it scales and offsets a signal, outputting `input * amount + offset`.

```
#import @t4sty/cecile-module-template as module-template
oscillator @frequency=220 > gain:vca @gain=0 > out
oscillator @frequency=0.5 > module-template @amount=0.5 @offset=0.5 > gain{ $gain:vca
```

## Inlets

| Name | What it does |
|------|--------------|
| `input` | The signal to scale. |
| `amount` | What the input is multiplied by, -10 to 10. |
| `offset` | What's added after, -10 to 10. |

## Outlets

| Name | What it does |
|------|--------------|
| `output` | `input * amount + offset`, or 0 where that isn't a finite number. |

## Development

```
bun install
bun run dev       # rebuilds on change and serves the module on localhost, from port 5174
bun test          # the module, and the built processor run as Cécile runs it
bun run build     # src/ → dist/processor.js, the single file Cécile loads
```

With `bun run dev` running, `#import http://localhost:5174 as module-template` in Cécile
loads the local build; run the import again after a change to reload it. If 5174 is taken,
e.g. by another module's dev server, it picks the next free port and prints the `#import`
to use (`PORT=…` forces one).

Publishing runs on GitHub Actions: push a tag `v<version>` matching `package.json`, and
`.github/workflows/publish.yml` typechecks, tests, builds and publishes to npm through
trusted publishing. `dist/` isn't committed: Cécile fetches modules from npm (through
jsDelivr or unpkg), and `prepublishOnly` builds it into the package.

/**
 * Build the two published artifacts:
 *   lib/index.js  — plain ESM Host half, bundled from src/host/index.js
 *   lib/client.js — browser module-loader factory for the Web half
 */
import { build } from 'esbuild'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const PACKAGE_NAME = 'dsh-mission-control'
const root = dirname(fileURLToPath(import.meta.url))
const out = resolve(root, 'lib')

const PLATFORM_EXTERNALS = [
  'react',
  'react/jsx-runtime',
  'react-dom',
  'react-dom/client',
  '@deepseek-ai/cordis',
  'zod',
]

function moduleLoaderFormat(id) {
  return {
    name: 'dsh-module-loader',
    setup(pluginBuild) {
      pluginBuild.onEnd(async (result) => {
        if (result.errors.length > 0) return
        const output = result.outputFiles?.[0]
        if (output === undefined) return
        const wrapped = [
          'window.__ModuleLoader__.load({',
          `  id: ${JSON.stringify(id)},`,
          '  factory(require) {',
          '    const module = { exports: {} };',
          '    const exports = module.exports;',
          '    (function (module, exports, require) {',
          output.text,
          '    })(module, exports, require);',
          '    return module.exports;',
          '  },',
          '});',
          '',
        ].join('\n')
        await writeFile(resolve(out, 'client.js'), wrapped, 'utf8')
      })
    },
  }
}

await rm(out, { recursive: true, force: true })
await mkdir(out, { recursive: true })

await build({
  entryPoints: [resolve(root, 'src/host/index.js')],
  outfile: resolve(out, 'index.js'),
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node20',
  sourcemap: false,
  legalComments: 'none',
  external: ['node:*'],
  logLevel: 'info',
})

const client = await build({
  entryPoints: [resolve(root, 'src/client/index.js')],
  outfile: resolve(out, 'client.js'),
  bundle: true,
  format: 'cjs',
  platform: 'browser',
  target: 'es2022',
  jsx: 'automatic',
  sourcemap: false,
  legalComments: 'none',
  external: PLATFORM_EXTERNALS,
  write: false,
  plugins: [moduleLoaderFormat(PACKAGE_NAME)],
  logLevel: 'info',
})

if (client.errors.length > 0) {
  console.error('client build failed')
  process.exitCode = 1
}
console.log('built lib/index.js and lib/client.js')

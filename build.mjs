/**
 * Build the plugin's browser artifact.
 *
 * The Web client loads plugin code as a CJS factory registered with
 * `window.__ModuleLoader__.load({ id, factory })`; only the shared platform
 * modules stay external and resolve through the injected `require`. Every
 * other dependency (clsx, diff, markdown parsing, shiki) is bundled so the
 * artifact is self-contained.
 *
 * The esbuild CLI binary is spawned directly instead of the package's JS API
 * so the build works in environments where the API's service subprocess
 * (piped stdio) is blocked.
 */
import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))
const packageJson = JSON.parse(await readFile(new URL('./package.json', import.meta.url), 'utf8'))
const id = packageJson.name
const environment = process.env.NODE_ENV ?? 'production'

/** Specifiers the shell resolves from its frozen module table. */
const PLATFORM_MODULES = [
  'react',
  'react/jsx-runtime',
  'react-dom',
  'react-dom/client',
  '@deepseek-ai/cordis',
  'zod',
  '@tanstack/react-virtual',
  '@deepseek-ai/dsh-client-store',
  '@deepseek-ai/dsh-client-ui-slots',
  '@deepseek-ai/dsh-client-ui-primitives',
  '@deepseek-ai/dsh-client-ui-dockkit',
]

const platform = `${process.platform}-${process.arch}`
const esbuildBinary = process.platform === 'win32'
  ? join(root, 'node_modules', '@esbuild', platform, 'esbuild.exe')
  : join(root, 'node_modules', '@esbuild', platform, 'bin', 'esbuild')

const banner = `window.__ModuleLoader__.load({ id: ${JSON.stringify(id)}, factory: (require) => { var module = { exports: {} }; var exports = module.exports;`
const footer = 'return module.exports; } });'

const args = [
  join('src', 'index.ts'),
  '--bundle',
  '--format=cjs',
  '--platform=browser',
  '--target=es2022',
  '--jsx=automatic',
  '--outfile=client.js',
  '--minify',
  '--legal-comments=none',
  '--log-level=info',
  `--define:process.env.NODE_ENV=${JSON.stringify(environment)}`,
  `--banner:js=${banner}`,
  `--footer:js=${footer}`,
  ...PLATFORM_MODULES.map(module => `--external:${module}`),
]

const result = spawnSync(esbuildBinary, args, { cwd: root, stdio: 'inherit' })
if (result.error !== undefined) {
  console.error(result.error)
  process.exit(1)
}
process.exit(result.status ?? 1)

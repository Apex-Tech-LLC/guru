// Runs a script of this folder on the app's own engine and words:
//   node docs/leaf/prototype/run.mjs make-data.mjs                    writes data.js again, the numbers and texts of every drawing
//   node docs/leaf/prototype/run.mjs make-data.mjs print next,week    the same, and shows these parts of it
// It bundles first because Node cannot resolve the app's imports without file endings. The clock is set to Los Angeles, as in the drawings.
import { build } from 'esbuild'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url)), [file, ...args] = process.argv.slice(2)
const out = join(here, '../../../node_modules/.cache/leaf', file)
await build({ entryPoints: [join(here, file)], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'warning' })
process.exit(spawnSync(process.execPath, [out, ...args], { stdio: 'inherit', windowsHide: true, env: { ...process.env, TZ: 'America/Los_Angeles', HERE: here } }).status ?? 1)

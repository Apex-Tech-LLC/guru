import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { configure, shutdown } from './harness.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../dist')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.ico': 'image/x-icon' }
const testHash = createHash('sha256').update('LOTUS-7').digest('hex')
const source = readFileSync(new URL('../../src/engine/betaGate.ts', import.meta.url), 'utf8')
const inviteHash = source.match(/INVITE_HASH = '([a-f0-9]+)'/)[1]
const server = createServer((request, response) => {
  try {
    const path = decodeURIComponent(new URL(request.url, 'http://local').pathname)
    if (!path.startsWith('/guru/')) { response.writeHead(404).end(); return }
    const file = resolve(root, path.slice(6) || 'index.html')
    if (!file.startsWith(root + sep)) { response.writeHead(403).end(); return }
    let body = readFileSync(file)
    if (/\.(js|html)$/.test(file)) body = Buffer.from(body.toString().replaceAll(inviteHash, testHash))
    response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(body)
  } catch { response.writeHead(404).end() }
})
const started = performance.now()
let failed = 0
try {
  await new Promise((ok, no) => { server.once('error', no); server.listen(0, '127.0.0.1', ok) })
  configure(`http://127.0.0.1:${server.address().port}/guru/`)
  const names = process.argv.slice(2)
  const modules = names.length ? names : readdirSync(new URL('.', import.meta.url)).filter(name => name.endsWith('.mjs') && !['run.mjs', 'harness.mjs'].includes(name)).map(name => name.slice(0, -4))
  const checks = []
  for (const name of modules) {
    const module = await import(`./${name}.mjs`)
    for (const [label, check] of Object.entries(module.checks ?? { [name]: module.default })) if (!process.env.CHECKS || process.env.CHECKS.split(',').includes(label)) checks.push({ label: name + ':' + label, check })
  }
  const queue = [...checks]
  await Promise.all(Array.from({ length: Math.min(2, checks.length) }, async () => {
    for (let job; (job = queue.shift());) {
      const before = performance.now()
      try { await job.check(); if (process.env.TIMING) console.log(job.label + ' ' + ((performance.now() - before) / 1000).toFixed(1) + ' s') } catch (error) { failed++; console.error(job.label + ': ' + error.message + ' ' + (error.stack?.match(/shell\.mjs:\d+:\d+/g)?.join(', ') ?? '')) }
    }
  }))
  console.log(`${checks.length} browser checks, ${failed} findings, ${((performance.now() - started) / 1000).toFixed(1)} s`)
} catch (error) { failed++; console.error(error.stack) }
finally { await shutdown(); await new Promise(ok => server.close(ok)) }
process.exitCode = failed ? 1 : 0

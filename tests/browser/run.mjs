import { readdirSync } from 'node:fs'
import { configure, shutdown } from './harness.mjs'
import { serveApp } from './server.mjs'

const started = performance.now()
let failed = 0, web
try {
  web = await serveApp()
  configure(web.url)
  const names = process.argv.slice(2)
  const modules = names.length ? names : readdirSync(new URL('.', import.meta.url)).filter(name => name.endsWith('.mjs') && !['run.mjs', 'harness.mjs', 'server.mjs'].includes(name)).map(name => name.slice(0, -4))
  const checks = []
  for (const name of modules) {
    const module = await import(`./${name}.mjs`)
    for (const [label, check] of Object.entries(module.checks ?? { [name]: module.default })) if (!process.env.CHECKS || process.env.CHECKS.split(',').includes(label)) checks.push({ label: name + ':' + label, check })
  }
  const queue = [...checks]
  await Promise.all(Array.from({ length: Math.min(2, checks.length) }, async () => {
    for (let job; (job = queue.shift());) {
      const before = performance.now()
      try { await job.check(); if (process.env.TIMING) console.log(job.label + ' ' + ((performance.now() - before) / 1000).toFixed(1) + ' s') } catch (error) { failed++; console.error(job.label + ': ' + error.message + ' ' + (error.stack?.match(/browser\/(?!harness)\w[\w-]*\.mjs:\d+:\d+/g)?.join(', ') ?? '')) }
    }
  }))
  console.log(`${checks.length} browser checks, ${failed} findings, ${((performance.now() - started) / 1000).toFixed(1)} s`)
} catch (error) { failed++; console.error(error.stack) }
finally { await shutdown(); await web?.stop() }
process.exitCode = failed ? 1 : 0

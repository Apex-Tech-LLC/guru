// Serves a folder from a free port of this computer, for the checks and for the pictures
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.ico': 'image/x-icon' }

/** `base` is the path the folder stands under, `swap` exchanges one word for another in pages and scripts */
export async function serve(folder, { base = '/', swap = null, versioned = false } = {}) {
  let version = 1
  const lazy = versioned ? readdirSync(resolve(folder, 'assets')).find(name => /^WhySheet-.*\.js$/.test(name)) : null
  const referrers = lazy ? readdirSync(resolve(folder, 'assets')).filter(name => name.endsWith('.js') && readFileSync(resolve(folder, 'assets', name), 'utf8').includes(lazy)) : []
  const server = createServer((request, response) => {
    try {
      const path = decodeURIComponent(new URL(request.url, 'http://local').pathname)
      if (!path.startsWith(base)) { response.writeHead(404).end(); return }
      let relative = path.slice(base.length) || 'index.html'
      if (versioned && lazy) relative = relative.replace(/WhySheet-check-v\d+\.js$/, lazy)
      const file = resolve(folder, relative)
      if (!file.startsWith(folder + sep)) { response.writeHead(403).end(); return }
      let body = readFileSync(file)
      if (versioned && version > 1 && /\.(js|html)$/.test(file)) {
        let text = body.toString().replaceAll(lazy, `WhySheet-check-v${version}.js`)
        if (relative === 'sw.js') {
          text = text.replace(/(url:["']index.html["'],revision:["'])[^"']+/, `$1check-version-${version}`)
          // Hashed importers keep their names in this fixture, so their changed text needs a revision too.
          for (const name of referrers) text = text.replaceAll(`url:"assets/${name}",revision:null`, `url:"assets/${name}",revision:"check-version-${version}"`)
        }
        if (relative === 'index.html') text = text.replace('<head>', `<head><meta name="guru-check-version" content="${version}">`)
        body = Buffer.from(text)
      }
      if (swap && /\.(js|html)$/.test(file)) body = Buffer.from(body.toString().replaceAll(...swap))
      response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(body)
    } catch { response.writeHead(404).end() }
  })
  await new Promise((ok, no) => { server.once('error', no); server.listen(0, '127.0.0.1', ok) })
  return { advance:() => ++version, url: `http://127.0.0.1:${server.address().port}${base}`, stop: () => new Promise(ok => server.close(ok)) }
}

/** The built app as GitHub Pages serves it. The real invite code is nowhere in this repository, so here the code is LOTUS-7 */
export function serveApp(options = {}) {
  const real = readFileSync(resolve(repo, 'src/engine/betaGate.ts'), 'utf8').match(/INVITE_HASH = '([a-f0-9]+)'/)[1]
  return serve(resolve(repo, 'dist'), { base: '/guru/', swap: [real, createHash('sha256').update('LOTUS-7').digest('hex')], ...options })
}

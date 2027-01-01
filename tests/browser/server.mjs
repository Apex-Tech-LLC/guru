// Serves a folder from a free port of this computer, for the checks and for the pictures
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.ico': 'image/x-icon' }

/** `base` is the path the folder stands under, `swap` exchanges one word for another in pages and scripts */
export async function serve(folder, { base = '/', swap = null } = {}) {
  const server = createServer((request, response) => {
    try {
      const path = decodeURIComponent(new URL(request.url, 'http://local').pathname)
      if (!path.startsWith(base)) { response.writeHead(404).end(); return }
      const file = resolve(folder, path.slice(base.length) || 'index.html')
      if (!file.startsWith(folder + sep)) { response.writeHead(403).end(); return }
      let body = readFileSync(file)
      if (swap && /\.(js|html)$/.test(file)) body = Buffer.from(body.toString().replaceAll(...swap))
      response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(body)
    } catch { response.writeHead(404).end() }
  })
  await new Promise((ok, no) => { server.once('error', no); server.listen(0, '127.0.0.1', ok) })
  return { url: `http://127.0.0.1:${server.address().port}${base}`, stop: () => new Promise(ok => server.close(ok)) }
}

/** The built app as GitHub Pages serves it. The real invite code is nowhere in this repository, so here the code is LOTUS-7 */
export function serveApp() {
  const real = readFileSync(resolve(repo, 'src/engine/betaGate.ts'), 'utf8').match(/INVITE_HASH = '([a-f0-9]+)'/)[1]
  return serve(resolve(repo, 'dist'), { base: '/guru/', swap: [real, createHash('sha256').update('LOTUS-7').digest('hex')] })
}

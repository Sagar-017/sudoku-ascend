// Tiny static server for the web build, behaving like GitHub Pages:
//   node tests/e2e/serve.mjs dist [/base-path] [port]
// Unknown paths get 404.html (or index.html) so app routes still load.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
const [root, prefix = '', port = '8099'] = process.argv.slice(2);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' };
http.createServer(async (req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (prefix && p.startsWith(prefix)) p = p.slice(prefix.length) || '/';
  if (p.endsWith('/')) p += 'index.html';
  try {
    const f = await readFile(join(root, p));
    res.writeHead(200, { 'content-type': types[extname(p)] ?? 'application/octet-stream' });
    res.end(f);
  } catch {
    let body;
    try { body = await readFile(join(root, '404.html')); } catch { body = await readFile(join(root, 'index.html')); }
    res.writeHead(404, { 'content-type': 'text/html' });
    res.end(body);
  }
}).listen(Number(port));

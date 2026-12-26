// Hands the built plugin (dist/) to RemNote on this computer. Nothing outside it can reach this.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const DIST = new URL('../dist/', import.meta.url).pathname;
const PORT = Number(process.env.PORT || 8091);
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.md': 'text/plain; charset=utf-8' };

createServer(async (req, res) => {
  const head = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' };
  try {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/+/, '') || 'index.html';
    if (path.startsWith('..')) throw new Error('outside');
    const file = await readFile(join(DIST, path));
    res.writeHead(200, { ...head, 'Content-Type': TYPE[extname(path)] ?? 'application/octet-stream' });
    res.end(req.method === 'HEAD' ? undefined : file);
  } catch {
    res.writeHead(404, head);
    res.end();
  }
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}/`));

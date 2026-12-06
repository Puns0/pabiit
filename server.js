const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = 3000;
const ROOT = path.resolve(__dirname);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm'
};

const server = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url, true);
  let pathname = decodeURIComponent(parsedUrl.pathname);

  // Set default CORS and caching headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Handle root
  if (pathname === '/') {
    pathname = '/index.html';
  }

  // Handle telemetry/vitals endpoints gracefully
  if (pathname === '/view' || pathname === '/vitals' || pathname === '/api/view' || pathname === '/api/vitals') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  let filePath = path.join(ROOT, pathname);

  // If path is a directory, check for index.html
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    const indexInDir = path.join(filePath, 'index.html');
    if (fs.existsSync(indexInDir)) {
      filePath = indexInDir;
    }
  }

  // If file doesn't exist, check clean URLs:
  // e.g. /profile -> /profile/index.html or /profile.html
  if (!fs.existsSync(filePath)) {
    const withIndex = path.join(filePath, 'index.html');
    const withHtml = filePath + '.html';
    if (fs.existsSync(withIndex)) {
      filePath = withIndex;
    } else if (fs.existsSync(withHtml)) {
      filePath = withHtml;
    } else if (pathname.startsWith('/work/')) {
      // Check if work slug exists in /work/slug/index.html
      const slug = pathname.replace('/work/', '').split('/')[0];
      const workIndex = path.join(ROOT, 'work', slug, 'index.html');
      if (fs.existsSync(workIndex)) {
        filePath = workIndex;
      }
    }
  }

  // Handle _rsc queries from Next.js: return 404 so Next.js client router cleanly falls back to browser navigation to the page
  if (parsedUrl.query && parsedUrl.query._rsc) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('RSC not supported');
    return;
  }

  // Final check
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    console.log(`[404] ${req.method} ${pathname} -> not found`);
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!DOCTYPE html><html><head><title>404 Not Found</title></head><body style="background:#111;color:#fff;font-family:monospace;padding:40px;"><h1>404: Not Found</h1><p>${pathname}</p><a href="/" style="color:#00c0ff">Return to Home</a></body></html>`);
    return;
  }

  const stat = fs.statSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  // Support Range requests for media
  const range = req.headers.range;
  if (range && (ext === '.mp4' || ext === '.webm')) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
    const chunksize = end - start + 1;
    const stream = fs.createReadStream(filePath, { start, end });
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunksize,
      'Content-Type': contentType
    });
    stream.pipe(res);
    return;
  }

  res.writeHead(200, {
    'Content-Length': stat.size,
    'Content-Type': contentType,
    'Cache-Control': 'no-cache'
  });

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`PABIT Portfolio Server running at http://localhost:${PORT}`);
});

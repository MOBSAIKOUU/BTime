// Local static server for browser/Lighthouse checks; no build tooling required.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const root = process.argv.includes('--dist') ? path.join(projectRoot, 'dist') : projectRoot;
const port = Number(process.env.PORT) || 4173;
const contentTypes = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
};
const hostingConfig = JSON.parse(fs.readFileSync(path.join(projectRoot, 'vercel.json'), 'utf8'));
const securityHeaders = hostingConfig.headers[0].headers;

function serveFile(request, response) {
  let file;
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  } catch {
    response.writeHead(400).end();
    return;
  }

  const insideRoot = file.startsWith(root + path.sep);
  const isHidden = path.relative(root, file).split(path.sep).some(part => part.startsWith('.'));
  if (!insideRoot || isHidden || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    response.writeHead(404).end();
    return;
  }

  for (const { key, value } of securityHeaders) response.setHeader(key, value);
  response.setHeader('Content-Type', contentTypes[path.extname(file)] || 'application/octet-stream');
  response.setHeader('Cache-Control', 'no-cache, max-age=0, must-revalidate');
  if (request.method === 'HEAD') {
    response.end();
    return;
  }
  fs.createReadStream(file).pipe(response);
}

http.createServer(serveFile).listen(port, '127.0.0.1', () => {
  console.log('BTime: http://127.0.0.1:' + port);
});

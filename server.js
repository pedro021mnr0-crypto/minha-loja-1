// Servidor da Ceifador Store: loja pública em "/" e painel de admin em ADMIN_PATH.
const http = require('http');
const fs = require('fs');
const path = require('path');
const cfg = require('./src/config');
const api = require('./src/api');

if (cfg.password.length < 8 || cfg.password === 'troque-esta-senha') {
  console.error('Defina ADMIN_PASSWORD no arquivo .env com pelo menos 8 caracteres.');
  console.error('Copie o .env.example para .env e troque a senha.');
  process.exit(1);
}

const PUBLICO = path.join(cfg.root, 'public');
const ADMIN = path.join(cfg.root, 'admin');

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};

const SEGURANCA = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
};

function arquivo(req, res, pasta, caminho, extra) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, SEGURANCA); return res.end(); }
  let rel;
  try { rel = decodeURIComponent(caminho); } catch (e) { res.writeHead(400, SEGURANCA); return res.end(); }
  if (rel.includes('\0')) { res.writeHead(400, SEGURANCA); return res.end(); }
  rel = path.normalize(rel).replace(/^([/\\])+/, '');
  if (rel === '.' || rel === '' || rel.endsWith(path.sep)) rel += 'index.html';
  const alvo = path.join(pasta, rel);
  if (!alvo.startsWith(pasta + path.sep)) { res.writeHead(403, SEGURANCA); return res.end(); }
  fs.readFile(alvo, (erro, dados) => {
    if (erro) { res.writeHead(404, { ...SEGURANCA, 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Página não encontrada.'); }
    res.writeHead(200, {
      ...SEGURANCA, ...extra,
      'Content-Type': TIPOS[path.extname(alvo)] || 'application/octet-stream',
      'Cache-Control': extra && extra['X-Robots-Tag'] ? 'no-store' : 'no-cache',
    });
    res.end(req.method === 'HEAD' ? undefined : dados);
  });
}

http.createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (pathname.startsWith('/api/')) return await api(req, res, pathname, SEGURANCA);
    if (pathname === cfg.adminPath) { res.writeHead(302, { Location: cfg.adminPath + '/' }); return res.end(); }
    if (pathname.startsWith(cfg.adminPath + '/')) {
      return arquivo(req, res, ADMIN, pathname.slice(cfg.adminPath.length), { 'X-Robots-Tag': 'noindex, nofollow' });
    }
    arquivo(req, res, PUBLICO, pathname, null);
  } catch (e) {
    console.error(e);
    res.writeHead(500); res.end('Erro no servidor.');
  }
}).listen(cfg.port, () => {
  console.log(`Loja:   http://localhost:${cfg.port}/`);
  console.log(`Painel: http://localhost:${cfg.port}${cfg.adminPath}/`);
});

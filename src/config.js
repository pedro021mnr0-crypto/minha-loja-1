// Lê o arquivo .env e expõe as configurações do servidor.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

try {
  for (const linha of fs.readFileSync(path.join(root, '.env'), 'utf8').split(/\r?\n/)) {
    const m = linha.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch (e) { /* sem .env, usa as variáveis do sistema */ }

module.exports = {
  root,
  port: Number(process.env.PORT) || 3000,
  password: process.env.ADMIN_PASSWORD || '',
  adminPath: '/' + (process.env.ADMIN_PATH || 'painel').replace(/^\/+|\/+$/g, ''),
  webhook: process.env.DISCORD_WEBHOOK || '',
  trustProxy: process.env.TRUST_PROXY === '1',
  secureCookie: process.env.COOKIE_SECURE === '1',
};

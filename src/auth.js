// Login do painel: senha do .env, sessão em cookie e bloqueio por tentativas.
const crypto = require('crypto');
const cfg = require('./config');

const sessoes = new Map();
const falhas = new Map();
const DURACAO = 8 * 60 * 60 * 1000;

const hash = (s) => crypto.createHash('sha256').update(String(s)).digest();
const igual = (a, b) => crypto.timingSafeEqual(hash(a), hash(b));

function ip(req) {
  if (cfg.trustProxy && req.headers['x-forwarded-for']) return String(req.headers['x-forwarded-for']).split(',')[0].trim();
  return req.socket.remoteAddress || '?';
}

function entrar(req, senha) {
  const chave = ip(req);
  const f = falhas.get(chave) || { n: 0, ate: 0 };
  if (Date.now() < f.ate) return { erro: 'Muitas tentativas. Aguarde 10 minutos.' };
  if (!igual(senha, cfg.password)) {
    f.n++;
    if (f.n >= 5) { f.ate = Date.now() + 10 * 60 * 1000; f.n = 0; }
    falhas.set(chave, f);
    return { erro: 'Senha incorreta.' };
  }
  falhas.delete(chave);
  const token = crypto.randomBytes(32).toString('hex');
  sessoes.set(token, Date.now() + DURACAO);
  return { token };
}

function sessao(req) {
  const m = (req.headers.cookie || '').match(/(?:^|; )adm=([a-f0-9]{64})/);
  if (!m) return null;
  const validade = sessoes.get(m[1]);
  if (!validade || validade < Date.now()) { sessoes.delete(m[1]); return null; }
  return m[1];
}

const sair = (token) => sessoes.delete(token);

const cookie = (token, maxAge) =>
  `adm=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}` + (cfg.secureCookie ? '; Secure' : '');

module.exports = { entrar, sessao, sair, cookie, ip, DURACAO };

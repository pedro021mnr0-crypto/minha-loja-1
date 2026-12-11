// Rotas da API. Públicas: /api/store e /api/orders. Admin: /api/admin/* (exige login).
const crypto = require('crypto');
const db = require('./db');
const auth = require('./auth');
const cfg = require('./config');

const STATUS = ['novo', 'pago', 'entregue', 'cancelado'];
const pedidosPorIp = new Map();

const texto = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const centavos = (v) => Math.round(v * 100) / 100;

function limpaProduto(b, antigo) {
  const nome = texto(b.name, 80);
  const categoria = texto(b.category, 40);
  const preco = Number(b.price);
  if (!nome || !categoria) throw { code: 400, msg: 'Informe nome e categoria.' };
  if (!(preco >= 0 && preco <= 100000)) throw { code: 400, msg: 'Preço inválido.' };
  const features = (Array.isArray(b.features) ? b.features : []).map((x) => texto(x, 80)).filter(Boolean).slice(0, 8);
  const id = antigo ? antigo.id : nome.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) + '-' + crypto.randomBytes(3).toString('hex');
  const image = texto(b.image, 3600000);
  if (image && !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) throw { code: 400, msg: 'Imagem do produto inválida.' };
  return { id, category: categoria, name: nome, price: centavos(preco), features, tag: texto(b.tag, 20), active: b.active !== false, image: image || (antigo && antigo.image) || '' };
}

function avisaDiscord(pedido) {
  if (!cfg.webhook.startsWith('https://discord.com/api/webhooks/')) return;
  const linhas = pedido.items.map((i) => `${i.qty}x ${i.name}`).join('\n');
  const content = `**Novo pedido ${pedido.id}**\nCliente: ${pedido.customer}\n${linhas}\nTotal: R$ ${pedido.total.toFixed(2).replace('.', ',')}`;
  fetch(cfg.webhook, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
  }).catch(() => {});
}

module.exports = async function api(req, res, p, headers) {
  const send = (code, obj, extra = {}) => {
    res.writeHead(code, { ...headers, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra });
    res.end(JSON.stringify(obj));
  };
  const fail = (code, msg) => send(code, { error: msg });

  const corpo = async () => {
    if (!/application\/json/.test(req.headers['content-type'] || '')) throw { code: 415, msg: 'Formato inválido.' };
    let total = 0;
    const partes = [];
    for await (const parte of req) {
      total += parte.length;
      if (total > 50000) throw { code: 413, msg: 'Pedido grande demais.' };
      partes.push(parte);
    }
    try { return JSON.parse(Buffer.concat(partes)); } catch (e) { throw { code: 400, msg: 'JSON inválido.' }; }
  };

  const m = req.method;
  try {
    // ---------- Público ----------
    if (p === '/api/store' && m === 'GET') {
      const s = db.read('settings');
      const produtos = db.read('products').filter((x) => x.active)
        .map(({ id, category, name, price, features, tag, image }) => ({ id, category, name, price, features, tag, image }));
      return send(200, { name: s.name, discord: s.discord, logo: s.logo || '', products: produtos });
    }

    if (p === '/api/orders' && m === 'POST') {
      const chave = auth.ip(req);
      const agora = Date.now();
      const recentes = (pedidosPorIp.get(chave) || []).filter((t) => agora - t < 3600000);
      if (recentes.length >= 10) return fail(429, 'Muitos pedidos seguidos. Tente mais tarde.');
      const b = await corpo();
      const cliente = texto(b.customer, 60);
      if (cliente.length < 2) return fail(400, 'Informe seu usuário do Discord.');
      if (!Array.isArray(b.items) || !b.items.length || b.items.length > 20) return fail(400, 'Carrinho vazio.');
      const produtos = db.read('products');
      const itens = [];
      for (const it of b.items) {
        const pr = produtos.find((x) => x.id === it.id && x.active);
        const qtd = Math.floor(Number(it.qty));
        if (!pr || !(qtd >= 1 && qtd <= 10)) return fail(400, 'Há um item inválido no carrinho.');
        itens.push({ id: pr.id, name: pr.name, price: pr.price, qty: qtd });
      }
      const pedidos = db.read('orders');
      const seq = pedidos.length ? pedidos[pedidos.length - 1].seq + 1 : 1;
      const pedido = {
        seq, id: 'CS-' + String(seq).padStart(4, '0'), createdAt: new Date().toISOString(),
        customer: cliente, items: itens, total: centavos(itens.reduce((t, i) => t + i.price * i.qty, 0)), status: 'novo',
      };
      pedidos.push(pedido);
      db.write('orders', pedidos);
      recentes.push(agora);
      pedidosPorIp.set(chave, recentes);
      avisaDiscord(pedido);
      return send(201, { id: pedido.id, total: pedido.total });
    }

    if (!p.startsWith('/api/admin/')) return fail(404, 'Não encontrado.');

    // ---------- Admin ----------
    if (p === '/api/admin/login' && m === 'POST') {
      const b = await corpo();
      const r = auth.entrar(req, b.password);
      if (r.erro) return fail(r.erro.startsWith('Muitas') ? 429 : 401, r.erro);
      return send(200, { ok: true }, { 'Set-Cookie': auth.cookie(r.token, auth.DURACAO / 1000) });
    }

    const token = auth.sessao(req);
    if (!token) return fail(401, 'Entre com a senha.');

    if (p === '/api/admin/logout' && m === 'POST') {
      auth.sair(token);
      return send(200, { ok: true }, { 'Set-Cookie': auth.cookie('', 0) });
    }

    if (p === '/api/admin/data' && m === 'GET') {
      return send(200, { settings: db.read('settings'), products: db.read('products'), orders: db.read('orders').reverse() });
    }

    if (p === '/api/admin/products' && m === 'POST') {
      const b = await corpo();
      const lista = db.read('products');
      const i = b.id ? lista.findIndex((x) => x.id === b.id) : -1;
      const produto = limpaProduto(b, i >= 0 ? lista[i] : null);
      if (i >= 0) lista[i] = produto; else lista.push(produto);
      db.write('products', lista);
      return send(200, produto);
    }

    let r = p.match(/^\/api\/admin\/products\/([\w-]+)$/);
    if (r && m === 'DELETE') {
      db.write('products', db.read('products').filter((x) => x.id !== r[1]));
      return send(200, { ok: true });
    }

    r = p.match(/^\/api\/admin\/orders\/(CS-\d+)$/);
    if (r && m === 'PATCH') {
      const b = await corpo();
      if (!STATUS.includes(b.status)) return fail(400, 'Status inválido.');
      const lista = db.read('orders');
      const pedido = lista.find((x) => x.id === r[1]);
      if (!pedido) return fail(404, 'Pedido não encontrado.');
      pedido.status = b.status;
      db.write('orders', lista);
      return send(200, pedido);
    }

    if (p === '/api/admin/settings' && m === 'PUT') {
      const b = await corpo();
      const nome = texto(b.name, 40);
      const discord = texto(b.discord, 200);
      if (!nome) return fail(400, 'Informe o nome da loja.');
      if (discord && !/^https:\/\/(discord\.gg|discord\.com\/invite)\/[\w-]+$/.test(discord)) {
        return fail(400, 'O convite deve ser como https://discord.gg/seucodigo');
      }
      const logo = texto(b.logo, 3600000);
      if (logo && !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(logo)) return fail(400, 'Logo inválida.');
      const s = { name: nome, discord, logo };
      db.write('settings', s);
      return send(200, s);
    }

    return fail(404, 'Não encontrado.');
  } catch (e) {
    if (e && e.code) return fail(e.code, e.msg);
    console.error(e);
    return fail(500, 'Erro no servidor.');
  }
};

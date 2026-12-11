// Loja pública: carrega os produtos do servidor, monta o carrinho e envia o pedido.
const $ = (id) => document.getElementById(id);
const brl = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } };

let S = { name: 'Ceifador Store', discord: '', products: [] };
let cart = load('ceifador-cart', {});
let hist = load('ceifador-pedidos', []);
let cat = 'Todos';

const byId = (id) => S.products.find((p) => p.id === id);
const cats = () => [...new Set(S.products.map((p) => p.category))];
const count = (c) => (c === 'Todos' ? S.products.length : S.products.filter((p) => p.category === c).length);

function list() {
  const q = $('q').value.trim().toLowerCase();
  const todas = ['Todos', ...cats()];
  $('rail').innerHTML = todas.map((c) => `<button class="cat" data-c="${esc(c)}" aria-pressed="${c === cat}"><b>${esc(c)}</b><small>${count(c)} produto${count(c) === 1 ? '' : 's'}</small></button>`).join('');
  $('mc').innerHTML = todas.map((c) => `<button data-c="${esc(c)}" data-jump>${esc(c)} (${count(c)})</button>`).join('');
  $('list').innerHTML = cats().filter((c) => cat === 'Todos' || c === cat).map((c) => {
    const cards = S.products.map((p) => p.category !== c || !p.name.toLowerCase().includes(q) ? '' :
      `<article class="card"><div class="art" role="img" aria-label="${esc(p.name)}">${p.image ? `<img class="product-photo" src="${esc(p.image)}" alt="${esc(p.name)}">` : ''}${p.tag ? `<span class="tag">${esc(p.tag)}</span>` : ''}</div><h3>${esc(p.name)}</h3><div class="price">${brl(p.price)}</div><ul>${p.features.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><button data-add="${esc(p.id)}">Adicionar ao carrinho</button></article>`).join('');
    const botao = cat === 'Todos' ? `<button data-c="${esc(c)}" data-jump>Ver todos →</button>` : '<button data-c="Todos">Mostrar tudo</button>';
    return cards && `<div class="group"><div class="head"><h3>${esc(c)}</h3>${botao}</div><div class="grid">${cards}</div></div>`;
  }).join('') || '<p>Nenhum produto encontrado. Tente outro nome.</p>';
}

function draw() {
  for (const id of Object.keys(cart)) if (!byId(id)) delete cart[id];
  let total = 0, n = 0;
  $('items').innerHTML = Object.keys(cart).map((id) => {
    const p = byId(id);
    total += p.price * cart[id]; n += cart[id];
    return `<div class="row"><span>${cart[id]}× ${esc(p.name)}<br>${brl(p.price * cart[id])}</span><button data-del="${esc(id)}">Remover 1</button></div>`;
  }).join('') || '<p>Seu carrinho está vazio. Adicione um produto para continuar.</p>';
  $('total').textContent = brl(total);
  $('count').textContent = n;
  $('send').disabled = !n;
  save('ceifador-cart', cart);
}

function historico() {
  $('hist').innerHTML = hist.length
    ? '<p>Pedidos feitos neste aparelho. O pagamento é combinado no ticket do Discord.</p>' + hist.map((h) => `<div class="row"><span>${esc(h)}</span></div>`).join('')
    : '<p>Nenhum pedido ainda. Os pedidos que você enviar aparecem aqui.</p>';
}

function discord() {
  document.querySelectorAll('.dc').forEach((a) => {
    if (S.discord) { a.href = S.discord; a.removeAttribute('aria-disabled'); }
    else { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); }
  });
}

function fechaMenus(manter) {
  document.querySelectorAll('[data-menu]').forEach((b) => {
    const abrir = b === manter && $(b.dataset.menu).hidden;
    $(b.dataset.menu).hidden = !abrir;
    b.setAttribute('aria-expanded', abrir);
  });
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b && b.dataset.menu) { fechaMenus(b); return; }
  fechaMenus();
  if (!b) return;
  const d = b.dataset;
  if (d.open) { if (d.open === 'orders') historico(); $(d.open).showModal(); }
  if ('close' in d) b.closest('dialog').close();
  if (d.go) $(d.go).scrollIntoView();
  if (d.slide) $('rail').scrollBy({ left: d.slide * 224, behavior: 'smooth' });
  if (d.c) { cat = d.c; list(); if ('jump' in d) $('produtos').scrollIntoView(); }
  if (d.add) { cart[d.add] = (cart[d.add] || 0) + 1; draw(); b.textContent = 'Adicionado ✓'; setTimeout(() => { b.textContent = 'Adicionar ao carrinho'; }, 900); }
  if (d.del) { if (--cart[d.del] < 1) delete cart[d.del]; draw(); }
});

$('q').oninput = () => { cat = 'Todos'; list(); };

$('send').onclick = async () => {
  const customer = $('who').value.trim();
  if (customer.length < 2) { $('msg').textContent = 'Informe seu usuário do Discord.'; $('who').focus(); return; }
  $('send').disabled = true;
  $('msg').textContent = 'Enviando...';
  try {
    const r = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customer, items: Object.entries(cart).map(([id, qty]) => ({ id, qty })) }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || 'Não foi possível enviar o pedido.');
    hist = [`${j.id} · ${new Date().toLocaleDateString('pt-BR')} · ${brl(j.total)}`, ...hist].slice(0, 20);
    save('ceifador-pedidos', hist);
    cart = {};
    draw();
    $('msg').textContent = `Pedido ${j.id} enviado! Abra um ticket no Discord e informe esse número para pagar.`;
  } catch (e) {
    $('msg').textContent = e.message;
    $('send').disabled = false;
  }
};

fetch('/api/store').then((r) => r.json()).then((j) => {
  S = j;
  document.title = S.name;
  $('brand').textContent = S.name.toUpperCase();
  if (S.logo) $('brand-logo').src = S.logo;
  list(); draw(); discord();
}).catch(() => { $('list').innerHTML = '<p>Não foi possível carregar os produtos. Tente de novo em instantes.</p>'; });

// Painel de admin: login, pedidos, produtos e configurações.
const $ = (s) => document.querySelector(s);
const brl = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STATUS = { novo: 'Novo', pago: 'Pago', entregue: 'Entregue', cancelado: 'Cancelado' };

let D = { settings: {}, products: [], orders: [] };
let editando = null;
let aviso;
let imagemProduto = '';
let logoLoja = '';

function toast(msg) {
  $('#toast').textContent = msg;
  clearTimeout(aviso);
  aviso = setTimeout(() => { $('#toast').textContent = ''; }, 3000);
}

function mostra(logado) {
  $('#login').hidden = logado;
  $('#app').hidden = !logado;
  if (!logado) $('#pw').focus();
}

async function api(metodo, url, corpo) {
  const r = await fetch('/api/admin/' + url, {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && url !== 'login') { mostra(false); throw new Error('Sua sessão expirou. Entre de novo.'); }
  if (!r.ok) throw new Error(j.error || 'Erro no servidor.');
  return j;
}

async function carrega() {
  D = await api('GET', 'data');
  $('#title').textContent = 'Painel · ' + D.settings.name;
  pedidos(); produtos();
  $('#sn').value = D.settings.name;
  $('#sd').value = D.settings.discord;
  logoLoja = D.settings.logo || '';
  $('#slpreview').src = logoLoja || '../assets/ceifador-logo.webp';
  mostra(true);
}

function pedidos() {
  const novos = D.orders.filter((o) => o.status === 'novo').length;
  const pagos = D.orders.filter((o) => o.status === 'pago' || o.status === 'entregue');
  const receita = pagos.reduce((t, o) => t + o.total, 0);
  $('#stats').innerHTML =
    `<div class="stat"><b>${novos}</b><span>Pedidos novos</span></div>` +
    `<div class="stat"><b>${brl(receita)}</b><span>Vendas pagas</span></div>` +
    `<div class="stat"><b>${D.orders.length}</b><span>Pedidos no total</span></div>`;
  const f = $('#filtro').value;
  const lista = D.orders.filter((o) => !f || o.status === f);
  $('#olist').innerHTML = lista.map((o) => `
    <div class="item">
      <div><b>${esc(o.id)}</b><span class="badge ${esc(o.status)}">${STATUS[o.status]}</span><br>
        <small>${new Date(o.createdAt).toLocaleString('pt-BR')} · Discord: ${esc(o.customer)}</small><br>
        ${o.items.map((i) => `${i.qty}× ${esc(i.name)}`).join(', ')}</div>
      <div><b>${brl(o.total)}</b><br>
        <select data-status="${esc(o.id)}" aria-label="Status do pedido ${esc(o.id)}">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${k === o.status ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
    </div>`).join('') || '<p class="hint">Nenhum pedido por aqui ainda.</p>';
}

function produtos() {
  $('#plist').innerHTML = D.products.map((p) => `
    <div class="item">
      <div><b>${esc(p.name)}</b>${p.active ? '' : '<span class="badge">Oculto</span>'}${p.tag ? `<span class="badge">${esc(p.tag)}</span>` : ''}<br>
        <small>${esc(p.category)} · ${brl(p.price)}</small>${p.image ? `<br><img class="thumb" src="${esc(p.image)}" alt="">` : ''}</div>
      <div class="actions"><button data-edit="${esc(p.id)}">Editar</button><button class="danger" data-del="${esc(p.id)}">Excluir</button></div>
    </div>`).join('') || '<p class="hint">Nenhum produto. Clique em Novo produto.</p>';
  $('#cl').innerHTML = [...new Set(D.products.map((p) => p.category))].map((c) => `<option value="${esc(c)}">`).join('');
}

function abreProduto(p) {
  editando = p ? p.id : null;
  $('#pdt').textContent = p ? 'Editar produto' : 'Novo produto';
  $('#pn').value = p ? p.name : '';
  $('#pc').value = p ? p.category : '';
  $('#pp').value = p ? p.price : '';
  $('#pf2').value = p ? p.features.join('\n') : '';
  $('#pt').value = p ? p.tag : '';
  imagemProduto = p ? (p.image || '') : '';
  $('#pi').value = '';
  $('#pipreview').hidden = !imagemProduto;
  if (imagemProduto) $('#pipreview').src = imagemProduto;
  $('#pa').checked = p ? p.active : true;
  $('#pd').showModal();
}

$('#lf').onsubmit = async (e) => {
  e.preventDefault();
  $('#lerr').textContent = '';
  try { await api('POST', 'login', { password: $('#pw').value }); $('#pw').value = ''; await carrega(); }
  catch (err) { $('#lerr').textContent = err.message; }
};

$('#out').onclick = async () => { try { await api('POST', 'logout'); } catch (e) { /* já saiu */ } mostra(false); };

document.querySelectorAll('[data-tab]').forEach((b) => {
  b.onclick = () => {
    document.querySelectorAll('[data-tab]').forEach((x) => {
      x.setAttribute('aria-pressed', x === b);
      $('#tab-' + x.dataset.tab).hidden = x !== b;
    });
  };
});

$('#filtro').onchange = pedidos;
$('#novo').onclick = () => abreProduto(null);
$('#pcancel').onclick = () => $('#pd').close();

document.addEventListener('change', async (e) => {
  const id = e.target.dataset && e.target.dataset.status;
  if (!id) return;
  try { await api('PATCH', 'orders/' + id, { status: e.target.value }); await carrega(); toast('Status atualizado.'); }
  catch (err) { toast(err.message); }
});

document.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.edit) abreProduto(D.products.find((p) => p.id === b.dataset.edit));
  if (b.dataset.del) {
    const p = D.products.find((x) => x.id === b.dataset.del);
    if (!confirm(`Excluir "${p.name}"? Isso não pode ser desfeito. Para só esconder da loja, use Editar.`)) return;
    try { await api('DELETE', 'products/' + p.id); await carrega(); toast('Produto excluído.'); } catch (err) { toast(err.message); }
  }
});

$('#pi').onchange = () => {
  const f = $('#pi').files[0]; if (!f) return;
  if (f.size > 2.5 * 1024 * 1024) { toast('A imagem deve ter no máximo 2,5 MB.'); $('#pi').value = ''; return; }
  const reader = new FileReader(); reader.onload = () => { imagemProduto = reader.result; $('#pipreview').src = imagemProduto; $('#pipreview').hidden = false; }; reader.readAsDataURL(f);
};
$('#sl').onchange = () => {
  const f = $('#sl').files[0]; if (!f) return;
  if (f.size > 2.5 * 1024 * 1024) { toast('A logo deve ter no máximo 2,5 MB.'); $('#sl').value = ''; return; }
  const reader = new FileReader(); reader.onload = () => { logoLoja = reader.result; $('#slpreview').src = logoLoja; }; reader.readAsDataURL(f);
};

$('#pf').onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api('POST', 'products', {
      id: editando, name: $('#pn').value, category: $('#pc').value.toUpperCase(), price: $('#pp').value,
      features: $('#pf2').value.split('\n'), tag: $('#pt').value, active: $('#pa').checked, image: imagemProduto,
    });
    $('#pd').close(); await carrega(); toast('Produto salvo.');
  } catch (err) { toast(err.message); }
};

$('#sf').onsubmit = async (e) => {
  e.preventDefault();
  try { await api('PUT', 'settings', { name: $('#sn').value, discord: $('#sd').value, logo: logoLoja }); await carrega(); toast('Configurações salvas.'); }
  catch (err) { toast(err.message); }
};

carrega().catch(() => mostra(false));

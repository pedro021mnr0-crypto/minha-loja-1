// Coloque aqui os links da loja
const LINKS={Discord:'https://discord.com/channels/@me'};
const P=[
['SISTEMAS RP','Concessionária',49.9,['Balcão interativo','Garagem salva','Preços configuráveis'],'MAIS VENDIDO'],
['SISTEMAS RP','Sistema de empregos',39.9,['Entregador, mecânico e taxista','Salário no jogo','Fácil de ajustar']],
['SISTEMAS RP','Inventário',34.9,['Limite de peso','Troca entre jogadores','Itens salvos']],
['ARTES','Logo do servidor',25,['Arte exclusiva','PNG em alta qualidade','Ícone para Discord']],
['ARTES','Tela de loading',30,['Animada','Nome da sua cidade','Regras na tela']],
['ARTES','Banner para Discord',20,['Arte exclusiva','Nas cores do servidor','Um ajuste incluso']],
['VIP','VIP Prata · 30 dias',12.9,['Cargo no Discord','Nome destacado','Canal exclusivo']],
['VIP','VIP Ouro · 30 dias',19.9,['Tudo do Prata','Fila prioritária','Visual exclusivo no jogo'],'PROMOÇÃO'],
['OTIMIZAÇÃO DE PC','Otimização de PC',35,['Ajustes no Windows','Gráficos do jogo','Atendimento no Discord']]];
const $=id=>document.getElementById(id),brl=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const CATS=[...new Set(P.map(p=>p[0]))];
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}},save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
let cart=load('ceifador-cart',{}),hist=load('ceifador-pedidos',[]),cat='Todos';
const count=c=>c==='Todos'?P.length:P.filter(p=>p[0]===c).length;
function list(){
const q=$('q').value.trim().toLowerCase();
$('rail').innerHTML=['Todos',...CATS].map(c=>`<button class="cat" data-c="${c}" aria-pressed="${c===cat}"><b>${c}</b><small>${count(c)} produto${count(c)>1?'s':''}</small></button>`).join('');
$('mc').innerHTML=['Todos',...CATS].map(c=>`<button data-c="${c}" data-jump>${c} (${count(c)})</button>`).join('');
$('list').innerHTML=CATS.filter(c=>cat==='Todos'||c===cat).map(c=>{
const cards=P.map((p,i)=>p[0]!==c||!p[1].toLowerCase().includes(q)?'':`<article class="card"><div class="art" role="img" aria-label="Ceifador">${p[4]?`<span class="tag">${p[4]}</span>`:''}</div><h3>${p[1]}</h3><div class="price">${brl(p[2])}</div><ul>${p[3].map(x=>`<li>${x}</li>`).join('')}</ul><button data-add="${i}">Adicionar ao carrinho</button></article>`).join('');
return cards&&`<div class="group"><div class="head"><h3>${c}</h3>${cat==='Todos'?`<button data-c="${c}" data-jump>Ver todos →</button>`:'<button data-c="Todos">Mostrar tudo</button>'}</div><div class="grid">${cards}</div></div>`}).join('')||'<p>Nenhum produto encontrado. Tente outro nome.</p>'}
function draw(){
let t=0,n=0;const ids=Object.keys(cart).filter(i=>P[i]);
$('items').innerHTML=ids.map(i=>{t+=P[i][2]*cart[i];n+=cart[i];return `<div class="row"><span>${cart[i]}× ${P[i][1]}<br>${brl(P[i][2]*cart[i])}</span><button data-del="${i}">Remover 1</button></div>`}).join('')||'<p>Seu carrinho está vazio. Adicione um produto para continuar.</p>';
$('total').textContent=brl(t);$('count').textContent=n;$('copy').disabled=!n;$('out').hidden=true;save('ceifador-cart',cart)}
function history_(){$('hist').innerHTML=hist.length?'<p>Pedidos copiados neste aparelho. O pagamento é confirmado no Discord.</p>'+hist.map(h=>`<div class="row"><span style="white-space:pre-line">${h}</span></div>`).join(''):'<p>Nenhum pedido ainda. Os pedidos que você copiar aparecem aqui.</p>'}
const closeMenus=keep=>document.querySelectorAll('[data-menu]').forEach(b=>{const open=b===keep&&$(b.dataset.menu).hidden;$(b.dataset.menu).hidden=!open;b.setAttribute('aria-expanded',open)});
$('invite').innerHTML=LINKS.Discord?`<a href="${LINKS.Discord}" target="_blank" rel="noopener" style="color:var(--rose)">Entrar no Discord</a>`:'<button disabled style="width:100%">Convite do Discord em breve</button>';
document.addEventListener('click',e=>{
const b=e.target.closest('button');
if(b&&b.dataset.menu){closeMenus(b);return}
closeMenus();if(!b)return;const d=b.dataset;
if(d.open){if(d.open==='orders')history_();$(d.open).showModal()}
if('close' in d)b.closest('dialog').close();
if(d.go)$(d.go).scrollIntoView();
if(d.slide)$('rail').scrollBy({left:d.slide*224,behavior:'smooth'});
if(d.c){cat=d.c;list();if('jump' in d)$('produtos').scrollIntoView()}
if(d.add){cart[d.add]=(cart[d.add]||0)+1;draw();b.textContent='Adicionado ✓';setTimeout(()=>b.textContent='Adicionar ao carrinho',900)}
if(d.del){if(--cart[d.del]<1)delete cart[d.del];draw()}});
$('q').oninput=()=>{cat='Todos';list()};
$('copy').onclick=()=>{const s='Pedido Ceifador Store\n'+Object.keys(cart).filter(i=>P[i]).map(i=>`${cart[i]}x ${P[i][1]} - ${brl(P[i][2]*cart[i])}`).join('\n')+'\nTotal: '+$('total').textContent;
if(hist[0]!==s){hist=[s,...hist].slice(0,10);save('ceifador-pedidos',hist)}
const fail=()=>{$('out').value=s;$('out').hidden=false;$('out').select();$('msg').textContent='Selecione e copie o texto abaixo.'};
navigator.clipboard?navigator.clipboard.writeText(s).then(()=>$('msg').textContent='Pedido copiado. Cole num ticket no Discord.',fail):fail()};
list();draw();

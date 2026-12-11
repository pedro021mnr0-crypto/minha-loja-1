# Ceifador Store

Loja com painel de admin separado, protegido por senha. Não usa nenhuma biblioteca externa: só precisa do **Node.js 18 ou mais novo** (nodejs.org).

## Como ligar no seu computador

1. Copie o arquivo `.env.example` para `.env`.
2. Abra o `.env` e troque `ADMIN_PASSWORD` por uma senha forte (mínimo 8 caracteres).
3. Troque também `ADMIN_PATH` por um endereço que só você saiba, por exemplo `gestao-x7k2`.
4. No terminal, dentro desta pasta, rode: `node server.js`
5. Abra a loja em http://localhost:3000/ e o painel em http://localhost:3000/gestao-x7k2/

## Estrutura

```
ceifador-store/
├── server.js          liga o servidor e entrega as páginas
├── package.json
├── .env.example       modelo das configurações (copie para .env)
├── src/
│   ├── config.js      lê o .env
│   ├── auth.js        login do painel, sessão e bloqueio de tentativas
│   ├── api.js         rotas: produtos, pedidos e admin
│   └── db.js          grava e lê os arquivos da pasta data
├── data/              seus dados (faça backup desta pasta)
│   ├── products.json
│   ├── orders.json
│   └── settings.json
├── public/            a LOJA (o que o cliente vê)
│   ├── index.html
│   ├── css/style.css
│   ├── js/app.js
│   └── assets/ceifador.jpg
└── admin/             o PAINEL (só abre no endereço secreto)
    ├── index.html
    ├── admin.css
    └── admin.js
```

## O que o painel faz

- **Pedidos:** vê quem pediu o quê, o total, e muda o status (novo, pago, entregue, cancelado).
- **Produtos:** cria, edita preço e vantagens, esconde da loja ou exclui.
- **Configurações:** nome da loja e convite do Discord.

A loja não tem nenhum botão ou link para o painel. Ele só abre digitando o endereço do `ADMIN_PATH` e depois a senha. Depois de 5 senhas erradas, o acesso fica bloqueado por 10 minutos.

## Como funciona a venda

O cliente escolhe os produtos, informa o usuário do Discord e envia o pedido. O servidor recalcula o total com os preços que estão no painel, então o cliente não consegue mudar o valor. Depois ele abre um ticket no seu Discord com o número do pedido e o pagamento é combinado ali.

Para receber um aviso no Discord a cada pedido novo, crie um webhook no canal (Editar canal, Integrações, Webhooks), cole o link em `DISCORD_WEBHOOK` no `.env` e reinicie.

## Colocar no ar

Este projeto precisa de um servidor que rode Node.js (uma VPS, Railway, Render, etc.). Hospedagem só de páginas, como GitHub Pages, não serve. Ao colocar no ar:

- Use **https** e mude `COOKIE_SECURE=1` no `.env`.
- Se estiver atrás de Nginx ou Cloudflare, use `TRUST_PROXY=1`.
- Faça backup da pasta `data/` com frequência.
- Nunca envie o arquivo `.env` para ninguém.

## Ainda não tem

Pagamento automático por PIX (hoje o pagamento é combinado no ticket do Discord) e login de clientes. Dá para adicionar com um provedor de pagamento, mas precisa de uma conta e de chaves suas.

// Banco de dados simples em arquivos JSON dentro da pasta data/.
const fs = require('fs');
const path = require('path');
const { root } = require('./config');

const dir = path.join(root, 'data');
const arquivo = (nome) => path.join(dir, nome + '.json');

const read = (nome) => JSON.parse(fs.readFileSync(arquivo(nome), 'utf8'));

// Grava num arquivo temporário e troca, para nunca deixar o arquivo pela metade.
const write = (nome, valor) => {
  const tmp = arquivo(nome) + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(valor, null, 2));
  fs.renameSync(tmp, arquivo(nome));
};

module.exports = { read, write };

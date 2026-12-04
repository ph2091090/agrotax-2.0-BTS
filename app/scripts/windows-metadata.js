const fs = require('fs');
const path = require('path');

const raizApp = path.resolve(__dirname, '..');
const raizProjeto = path.resolve(raizApp, '..');

function lerPacote() {
  return JSON.parse(fs.readFileSync(path.join(raizApp, 'package.json'), 'utf8'));
}

// Fonte unica dos metadados do Windows. Qualquer script que grave versao,
// empresa, descricao ou direitos autorais deve usar esta funcao para evitar
// que os tres executaveis (app, portatil e instalador) fiquem divergentes.
function metadadosWindows() {
  const pacote = lerPacote();
  const partes = String(pacote.version || '0.0.0')
    .split('.')
    .map((valor) => Number.parseInt(valor, 10) || 0);
  const maior = partes[0] || 0;
  const menor = partes[1] || 0;
  const patch = partes[2] || 0;
  const build = 0;

  return {
    versao: {
      maior,
      menor,
      patch,
      build,
      texto: `${maior}.${menor}.${patch}.${build}`,
      curta: `${maior}.${menor}.${patch}`,
    },
    empresa: (pacote.author && pacote.author.name) || 'AgroTax',
    produto: (pacote.build && pacote.build.productName) || 'AGROTAX',
    descricao: pacote.description || 'Calculadora tributaria e catalogo de produtos do AgroTax',
    nomeInterno: 'AGROTAX',
    copyright: (pacote.build && pacote.build.copyright) || 'Copyright (C) 2026 AgroTax',
    marca: (pacote.build && pacote.build.win && pacote.build.win.legalTrademarks) || 'AGROTAX',
    site: pacote.homepage || 'https://agrotax-2-0-bts.onrender.com/',
    appId: (pacote.build && pacote.build.appId) || 'br.com.agrotax.desktop',
    icone: path.join(raizApp, 'assets/icons/agrotax.ico'),
  };
}

module.exports = { raizApp, raizProjeto, lerPacote, metadadosWindows };

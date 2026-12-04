const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { raizApp, metadadosWindows } = require('./windows-metadata');

// Pacote MSIX/AppX para a Microsoft Store. A identidade (identityName) e o
// publisher sao fornecidos pelo Partner Center e NAO podem ser inventados.
// Sem essas variaveis o script falha de forma explicita, sem gerar pacote.

const pastaSaida = path.join(raizApp, 'build', 'windows');
const desempacotado = path.join(pastaSaida, 'win-unpacked');
const cli = path.join(raizApp, 'node_modules/electron-builder/out/cli/cli.js');
const metadados = metadadosWindows();

function lerVariavel(nome) {
  return String(process.env[nome] || '').trim();
}

function main() {
  const identityName = lerVariavel('AGROTAX_STORE_IDENTITY_NAME');
  const publisher = lerVariavel('AGROTAX_STORE_PUBLISHER');
  const publisherDisplayName = lerVariavel('AGROTAX_STORE_PUBLISHER_DISPLAY_NAME') || metadados.empresa;

  if (!identityName || !publisher) {
    console.error('Build da Microsoft Store nao configurado.');
    console.error('Defina as variaveis obtidas no Partner Center:');
    console.error('  AGROTAX_STORE_IDENTITY_NAME       (ex.: 12345AgroTax.AGROTAX)');
    console.error('  AGROTAX_STORE_PUBLISHER           (ex.: CN=00000000-0000-0000-0000-000000000000)');
    console.error('  AGROTAX_STORE_PUBLISHER_DISPLAY_NAME (opcional)');
    console.error('');
    console.error('Depois rode: npm run windows:build && npm run windows:store');
    process.exit(1);
  }

  if (!fs.existsSync(path.join(desempacotado, 'Agrotax.exe'))) {
    console.error('Pasta win-unpacked nao encontrada. Rode primeiro: npm run windows:build');
    process.exit(1);
  }

  const argumentos = [
    cli,
    '--win',
    'appx',
    '--x64',
    '--prepackaged',
    desempacotado,
    '--config.appx.identityName=' + identityName,
    '--config.appx.publisher=' + publisher,
    '--config.appx.publisherDisplayName=' + publisherDisplayName,
    '--config.appx.applicationId=AgroTax',
    '--config.appx.displayName=AGROTAX',
  ];

  console.log('[agrotax] gerando pacote AppX/MSIX para a Microsoft Store...');
  const resultado = spawnSync(process.execPath, argumentos, {
    cwd: raizApp,
    stdio: 'inherit',
    env: Object.assign({}, process.env),
  });
  if (resultado.status !== 0) throw new Error('electron-builder falhou ao gerar o pacote AppX (codigo ' + resultado.status + ').');

  const pacotes = fs.readdirSync(pastaSaida).filter((arquivo) => /\.(appx|msix|appxbundle|msixbundle)$/i.test(arquivo));
  if (!pacotes.length) throw new Error('Nenhum pacote AppX/MSIX foi gerado em ' + pastaSaida);
  for (const pacote of pacotes) console.log('[agrotax] ' + path.relative(raizApp, path.join(pastaSaida, pacote)));
}

try {
  main();
} catch (erro) {
  console.error(erro.message);
  process.exit(1);
}

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { marcaExecutavel } = require('./mark-exe');
const { assinarSeConfigurado } = require('./sign-windows');
const { raizApp, raizProjeto, metadadosWindows } = require('./windows-metadata');

const saida = path.join(raizApp, 'build/windows');
const cli = path.join(raizApp, 'node_modules/electron-builder/out/cli/cli.js');
const portatil = path.join(saida, 'Agrotax.exe');
const instalador = path.join(saida, 'Agrotax-Setup.exe');
const desempacotado = path.join(saida, 'win-unpacked');
const payload = path.join(saida, 'payload');
const scriptNsis = path.join(saida, 'agrotax-setup.nsi');
const metadados = metadadosWindows();

function rodarElectronBuilder(argumentos, rotulo) {
  const resultado = spawnSync(process.execPath, [cli].concat(argumentos), {
    cwd: raizApp,
    stdio: 'inherit',
    env: Object.assign({}, process.env),
  });
  if (resultado.status !== 0) throw new Error(rotulo + ' falhou (codigo ' + resultado.status + ').');
}

function rodarScript(nome, argumentos) {
  const resultado = spawnSync(process.execPath, [path.join(__dirname, nome)].concat(argumentos || []), {
    cwd: raizApp,
    stdio: 'inherit',
    env: Object.assign({}, process.env),
  });
  if (resultado.status !== 0) throw new Error(nome + ' falhou (codigo ' + resultado.status + ').');
}

function limparGerados() {
  fs.mkdirSync(saida, { recursive: true });
  // Limpa somente o que este pipeline gera. Os .exe finais nunca sao reeditados
  // depois que o NSIS compila o instalador: isso invalidaria o CRC interno.
  for (const alvo of [portatil, instalador, desempacotado, payload, scriptNsis,
    path.join(saida, 'builder-debug.yml')]) {
    fs.rmSync(alvo, { recursive: true, force: true });
  }
}

function removerArquivosDesnecessarios() {
  // O elevate.exe e um auxiliar nao assinado de elevacao de privilegios. O
  // AGROTAX solicita asInvoker e nunca eleva, entao o arquivo nao e necessario
  // e sua presenca apenas aumenta a superficie de verificacao por antivirus.
  const elevate = path.join(desempacotado, 'resources', 'elevate.exe');
  if (fs.existsSync(elevate)) {
    fs.rmSync(elevate, { force: true });
    console.log('[agrotax] removido auxiliar de elevacao nao utilizado: resources/elevate.exe');
  }
}

function localizarPortatilGerado() {
  const exes = fs.readdirSync(saida)
    .filter((arquivo) => arquivo.toLowerCase().endsWith('.exe'))
    .filter((arquivo) => arquivo.toLowerCase() !== 'agrotax-setup.exe');
  if (!exes.length) throw new Error('Nenhum .exe portatil foi gerado em ' + saida);
  if (exes.includes('Agrotax.exe')) return portatil;
  const origem = path.join(saida, exes[0]);
  fs.copyFileSync(origem, portatil);
  fs.rmSync(origem, { force: true });
  return portatil;
}

function sha256(arquivo) {
  return crypto.createHash('sha256').update(fs.readFileSync(arquivo)).digest('hex');
}

function gerarChecksums() {
  const linhas = [portatil, instalador]
    .filter((arquivo) => fs.existsSync(arquivo))
    .map((arquivo) => sha256(arquivo) + '  ' + path.basename(arquivo));
  const destino = path.join(saida, 'SHA256SUMS.txt');
  fs.writeFileSync(destino, linhas.join('\n') + '\n', 'utf8');
  console.log('[agrotax] ' + path.relative(raizProjeto, destino));
}

async function main() {
  limparGerados();

  console.log('[agrotax] etapa 1/3: gerando aplicativo desempacotado...');
  rodarElectronBuilder(['--win', '--dir', '--x64'], 'electron-builder --dir');

  const exeDesempacotado = path.join(desempacotado, 'Agrotax.exe');
  if (!fs.existsSync(exeDesempacotado)) {
    throw new Error('Executavel nao encontrado em ' + exeDesempacotado);
  }

  removerArquivosDesnecessarios();
  await marcaExecutavel(exeDesempacotado, metadados.icone);
  assinarSeConfigurado([exeDesempacotado]);

  console.log('[agrotax] etapa 2/3: gerando executavel portatil...');
  rodarElectronBuilder(
    ['--win', 'portable', '--x64', '--prepackaged', desempacotado],
    'electron-builder portable'
  );
  const gerado = localizarPortatilGerado();
  assinarSeConfigurado([gerado]);

  // O alvo portable do electron-builder recria o elevate.exe dentro de
  // win-unpacked ao empacotar. Removemos de novo para que a pasta distribuida
  // e o instalador (que copia win-unpacked) fiquem sem o auxiliar nao usado.
  removerArquivosDesnecessarios();

  console.log('[agrotax] etapa 3/3: gerando instalador NSIS...');
  rodarScript('make-installer.js');
  assinarSeConfigurado([instalador]);

  for (const arquivo of [portatil, instalador]) {
    if (!fs.existsSync(arquivo)) throw new Error('Artefato ausente: ' + arquivo);
  }

  rodarScript('verify-windows.js');
  gerarChecksums();

  fs.rmSync(payload, { recursive: true, force: true });
  for (const arquivo of [portatil, instalador]) {
    console.log('[agrotax] ' + path.relative(raizProjeto, arquivo));
  }
  console.log('[agrotax] Build Windows concluido.');
}

main().catch((erro) => {
  console.error(erro);
  process.exit(1);
});

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const raizApp = path.resolve(__dirname, '..');
const raizProjeto = path.resolve(raizApp, '..');
const saida = path.join(raizApp, 'build/windows');
const cli = path.join(raizApp, 'node_modules/electron-builder/out/cli/cli.js');
const portatil = path.join(saida, 'Agrotax.exe');
const instalador = path.join(saida, 'Agrotax-Setup.exe');
const desempacotado = path.join(saida, 'win-unpacked');
const payload = path.join(saida, 'payload');

// Limpa somente os gerados pelo build Windows. Nunca editamos os .exe finais
// depois que o NSIS os compila: qualquer alteração quebra o CRC do instalador.
fs.mkdirSync(saida, { recursive: true });
for (const alvo of [portatil, instalador, desempacotado, payload,
  path.join(saida, 'agrotax-setup.nsi'), path.join(saida, 'builder-debug.yml')]) {
  fs.rmSync(alvo, { recursive: true, force: true });
}

const resultado = spawnSync(process.execPath, [cli, '--win', '--x64'], {
  cwd: raizApp,
  stdio: 'inherit',
  env: Object.assign({}, process.env),
});
if (resultado.status !== 0) throw new Error('electron-builder falhou (código ' + resultado.status + ').');

const encontrados = fs.readdirSync(saida).filter((arquivo) => arquivo.toLowerCase().endsWith('.exe'));
if (!encontrados.length) throw new Error('Nenhum .exe portátil foi gerado em ' + saida);
const gerado = path.join(saida, encontrados[0]);
if (gerado !== portatil) fs.copyFileSync(gerado, portatil);

const resultadoInstalador = spawnSync(process.execPath, [path.join(__dirname, 'make-installer.js')], {
  cwd: raizApp,
  stdio: 'inherit',
  env: Object.assign({}, process.env),
});
if (resultadoInstalador.status !== 0) {
  throw new Error('Geração do instalador falhou (código ' + resultadoInstalador.status + ').');
}

for (const arquivo of ['Agrotax.exe', 'Agrotax-Setup.exe']) {
  const caminho = path.join(saida, arquivo);
  if (!fs.existsSync(caminho)) throw new Error('Artefato ausente: ' + caminho);
  console.log('[agrotax] ' + path.relative(raizProjeto, caminho));
}
console.log('[agrotax] Build Windows concluído. Não reeditar os .exe finais.');

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { raizApp, raizProjeto, metadadosWindows } = require('./windows-metadata');

const saida = path.join(raizApp, 'build/windows');
const payload = path.join(saida, 'payload');
const desempacotado = path.join(saida, 'win-unpacked');
const script = path.join(saida, 'agrotax-setup.nsi');
const instalador = path.join(saida, 'Agrotax-Setup.exe');
const icon = metadadosWindows().icone;
const nsis = path.join(raizApp, '.toolchain/nsis');
const makensis = path.join(nsis, 'usr/bin/makensis');
const nsisShare = path.join(nsis, 'usr/share');
const nsisWindows = process.env.NSIS_PATH || path.join(raizApp, '.toolchain/nsis-windows');
const makensisWindows = process.env.MAKENSIS ||
  (fs.existsSync(path.join(nsisWindows, 'makensis.exe')) ? path.join(nsisWindows, 'makensis.exe') : nsisWindows);

const metadados = metadadosWindows();
const versao = metadados.versao;

// A versao e o icone do instalador sao definidos no proprio script NSIS
// (VIProductVersion / VIAddVersionKey / Icon). Nao reescrever o .exe depois do
// makensis: isso invalida o CRC interno e produz
// "NSIS Error: Installer integrity check has failed".

function tamanhoEmKb(diretorio) {
  let total = 0;
  for (const item of fs.readdirSync(diretorio, { withFileTypes: true })) {
    const caminho = path.join(diretorio, item.name);
    total += item.isDirectory() ? tamanhoEmKb(caminho) : fs.statSync(caminho).size;
  }
  return Math.ceil(total / 1024);
}

function prepararPayload() {
  fs.rmSync(payload, { recursive: true, force: true });
  fs.mkdirSync(payload, { recursive: true });
  fs.cpSync(desempacotado, payload, { recursive: true });

  const elevate = path.join(payload, 'resources', 'elevate.exe');
  if (fs.existsSync(elevate)) fs.rmSync(elevate, { force: true });

  const original = path.join(payload, 'AGROTAX.exe');
  const renomeado = path.join(payload, 'Agrotax.exe');
  if (!fs.existsSync(renomeado) && fs.existsSync(original)) fs.renameSync(original, renomeado);
  if (!fs.existsSync(renomeado)) throw new Error('Executavel nao encontrado em win-unpacked.');
  return renomeado;
}

function gerarScript(tamanhoKb) {
  const nome = 'AGROTAX ' + versao.curta;
  const chave = 'Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\AGROTAX';
  const conteudo = [
    'Unicode true',
    'SetCompressor /SOLID lzma',
    'SetCompressorDictSize 64',
    'Name "' + nome + '"',
    'BrandingText "AgroTax"',
    'OutFile "' + instalador + '"',
    'InstallDir "$LOCALAPPDATA\\AGROTAX"',
    'InstallDirRegKey HKCU "' + chave + '" "InstallLocation"',
    'RequestExecutionLevel user',
    'Icon "' + icon + '"',
    'UninstallIcon "' + icon + '"',
    'VIProductVersion "' + versao.texto + '"',
    'VIAddVersionKey "CompanyName" "' + metadados.empresa + '"',
    'VIAddVersionKey "FileDescription" "' + metadados.descricao + '"',
    'VIAddVersionKey "FileVersion" "' + versao.texto + '"',
    'VIAddVersionKey "InternalName" "' + metadados.nomeInterno + '"',
    'VIAddVersionKey "LegalCopyright" "' + metadados.copyright + '"',
    'VIAddVersionKey "LegalTrademarks" "' + metadados.marca + '"',
    'VIAddVersionKey "OriginalFilename" "Agrotax-Setup.exe"',
    'VIAddVersionKey "ProductName" "' + metadados.produto + '"',
    'VIAddVersionKey "ProductVersion" "' + versao.texto + '"',
    'VIAddVersionKey "Comments" "Instalador do AGROTAX para Windows 10 e 11"',
    '',
    '!include "MUI2.nsh"',
    '!define MUI_ABORTWARNING',
    '!define MUI_ICON "' + icon + '"',
    '!define MUI_UNICON "' + icon + '"',
    '!define MUI_FINISHPAGE_RUN "$INSTDIR\\Agrotax.exe"',
    '!define MUI_FINISHPAGE_RUN_TEXT "Executar o AGROTAX"',
    '!insertmacro MUI_PAGE_WELCOME',
    '!insertmacro MUI_PAGE_DIRECTORY',
    '!insertmacro MUI_PAGE_INSTFILES',
    '!insertmacro MUI_PAGE_FINISH',
    '!insertmacro MUI_UNPAGE_CONFIRM',
    '!insertmacro MUI_UNPAGE_INSTFILES',
    '!insertmacro MUI_LANGUAGE "PortugueseBR"',
    '!insertmacro MUI_LANGUAGE "English"',
    '',
    'Section "AGROTAX" SecPrincipal',
    '  SectionIn RO',
    '  SetOutPath "$INSTDIR"',
    '  File /r "' + payload + '\\*"',
    '  WriteUninstaller "$INSTDIR\\Uninstall.exe"',
    '  CreateDirectory "$SMPROGRAMS\\AGROTAX"',
    '  CreateShortcut "$SMPROGRAMS\\AGROTAX\\AGROTAX.lnk" "$INSTDIR\\Agrotax.exe" "" "$INSTDIR\\Agrotax.exe" 0',
    '  CreateShortcut "$DESKTOP\\AGROTAX.lnk" "$INSTDIR\\Agrotax.exe" "" "$INSTDIR\\Agrotax.exe" 0',
    '  WriteRegStr HKCU "' + chave + '" "DisplayName" "' + nome + '"',
    '  WriteRegStr HKCU "' + chave + '" "DisplayVersion" "' + versao.curta + '"',
    '  WriteRegDWORD HKCU "' + chave + '" "VersionMajor" ' + versao.maior,
    '  WriteRegDWORD HKCU "' + chave + '" "VersionMinor" ' + versao.menor,
    '  WriteRegStr HKCU "' + chave + '" "Publisher" "' + metadados.empresa + '"',
    '  WriteRegStr HKCU "' + chave + '" "DisplayIcon" "$INSTDIR\\Agrotax.exe,0"',
    '  WriteRegStr HKCU "' + chave + '" "InstallLocation" "$INSTDIR"',
    '  WriteRegStr HKCU "' + chave + '" "UninstallString" \'"$INSTDIR\\Uninstall.exe"\'',
    '  WriteRegStr HKCU "' + chave + '" "QuietUninstallString" \'"$INSTDIR\\Uninstall.exe" /S\'',
    '  WriteRegStr HKCU "' + chave + '" "URLInfoAbout" "' + metadados.site + '"',
    '  WriteRegStr HKCU "' + chave + '" "HelpLink" "' + metadados.site + '"',
    '  WriteRegStr HKCU "' + chave + '" "Comments" "' + metadados.descricao + '"',
    '  WriteRegDWORD HKCU "' + chave + '" "EstimatedSize" ' + tamanhoKb,
    '  WriteRegDWORD HKCU "' + chave + '" "NoModify" 1',
    '  WriteRegDWORD HKCU "' + chave + '" "NoRepair" 1',
    'SectionEnd',
    '',
    'Section "Uninstall"',
    '  Delete "$DESKTOP\\AGROTAX.lnk"',
    '  Delete "$SMPROGRAMS\\AGROTAX\\AGROTAX.lnk"',
    '  RMDir "$SMPROGRAMS\\AGROTAX"',
    '  DeleteRegKey HKCU "' + chave + '"',
    '  Delete "$INSTDIR\\Uninstall.exe"',
    '  RMDir /r "$INSTDIR"',
    '  IfSilent limparDadosFim',
    '  MessageBox MB_YESNO|MB_ICONQUESTION "Deseja remover tambem os dados e configuracoes do AGROTAX?" IDNO limparDadosFim',
    '  RMDir /r "$APPDATA\\agrotax-apps"',
    '  limparDadosFim:',
    'SectionEnd',
    '',
  ].join('\n');
  // O makensis le o script na codepage ANSI quando nao ha BOM. O BOM UTF-8
  // garante que acentos dos metadados nao virem "tributÃ¡ria".
  fs.writeFileSync(script, '\uFEFF' + conteudo, 'utf8');
}

function compilar() {
  if (process.platform === 'win32') {
    if (!fs.existsSync(makensisWindows)) {
      throw new Error('NSIS do Windows nao encontrado. Defina NSIS_PATH com a pasta do NSIS ou MAKENSIS com o executavel.');
    }
    const resultado = spawnSync(makensisWindows, [script], {
      cwd: raizApp,
      stdio: 'inherit',
      env: Object.assign({}, process.env),
    });
    if (resultado.status !== 0) throw new Error('makensis falhou (codigo ' + resultado.status + ').');
    if (!fs.existsSync(instalador)) throw new Error('Instalador nao foi gerado: ' + instalador);
    console.log('[agrotax] ' + path.relative(raizProjeto, instalador));
    return Promise.resolve();
  }

  const args = [
    '--ro-bind', '/', '/',
    '--bind', nsisShare, '/usr/share',
    '--bind', raizProjeto, raizProjeto,
    '--bind', '/tmp', '/tmp',
    '--',
    makensis,
    script,
  ];
  const resultado = spawnSync('bwrap', args, {
    cwd: raizApp,
    stdio: 'inherit',
    env: Object.assign({}, process.env, { LC_ALL: 'C.UTF-8' }),
  });
  if (resultado.status !== 0) throw new Error('makensis falhou (codigo ' + resultado.status + ').');
  if (!fs.existsSync(instalador)) throw new Error('Instalador nao foi gerado: ' + instalador);
  console.log('[agrotax] ' + path.relative(raizProjeto, instalador));
  return Promise.resolve();
}

async function main() {
  if (!fs.existsSync(desempacotado)) throw new Error('Pasta win-unpacked nao encontrada.');
  if (process.platform !== 'win32' && !fs.existsSync(makensis)) throw new Error('NSIS local nao encontrado em ' + nsis);
  prepararPayload();
  const tamanhoKb = tamanhoEmKb(payload);
  gerarScript(tamanhoKb);
  await compilar();
}

main().catch((erro) => {
  console.error(erro);
  process.exit(1);
});

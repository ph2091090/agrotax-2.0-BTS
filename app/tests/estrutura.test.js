const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '..');
const raizProjeto = path.resolve(raiz, '..');
const ler = (arquivo) => fs.readFileSync(path.join(raiz, arquivo), 'utf8');
const urlOficial = 'https://agrotax-2-0-bts.onrender.com/';

test('configuração usa a URL oficial documentada no README original', () => {
  const config = JSON.parse(ler('shared/config/app.config.json'));
  const readme = fs.readFileSync(path.join(raizProjeto, 'README.md'), 'utf8');
  assert.equal(config.productionUrl, urlOficial);
  assert.ok(readme.includes(config.productionUrl));
  for (const origem of config.externalLinkAllowlist) {
    if (origem.includes('onrender.com')) assert.equal(origem, urlOficial);
  }
});

test('pacote Android é br.com.agrotax.app', () => {
  const config = JSON.parse(ler('capacitor.config.json'));
  assert.equal(config.appId, 'br.com.agrotax.app');
  assert.equal(config.appName, 'AGROTAX');
  assert.equal(config.server.url, urlOficial);
  assert.match(ler('android/app/build.gradle'), /applicationId "br\.com\.agrotax\.app"/);
});

test('MainActivity aplica CSS e JS adaptativos e trata erro de conexão', () => {
  const codigo = ler('android/app/src/main/java/br/com/agrotax/app/MainActivity.java');
  assert.match(codigo, /addWebViewListener/);
  assert.match(codigo, /evaluateJavascript/);
  assert.match(codigo, /onBackPressed/);
  assert.match(codigo, /avisarSemConexao/);
});

test('MainActivity lê o CSS com o nome gerado pelo sync-web', () => {
  const codigo = ler('android/app/src/main/java/br/com/agrotax/app/MainActivity.java');
  const sync = ler('scripts/sync-web.js');
  assert.match(codigo, /lerAsset\("public\/mobile\/app-adapter\.css"\)/);
  assert.match(sync, /'css\/app-adapter\.css'/);
  assert.ok(fs.existsSync(path.join(raiz, 'shared/web/mobile/app-adapter.css')));
  assert.ok(fs.existsSync(path.join(raiz, 'shared/web/mobile/adapter.css')));
});

test('adapter mobile expõe câmera, galeria, arquivos, compartilhamento e notificações', () => {
  const js = ler('shared/mobile/adapter.js');
  for (const nome of ['pickImage', 'shareFile', 'downloadText', 'openExternal', 'openDocument', 'notify', 'networkStatus', 'logout']) {
    assert.ok(js.includes(nome + ':'), 'método ausente: ' + nome);
  }
});

test('Electron mantém isolamento, sandbox e desativa nodeIntegration', () => {
  const main = ler('windows/main.js');
  assert.match(main, /contextIsolation: true/);
  assert.match(main, /nodeIntegration: false/);
  assert.match(main, /sandbox: true/);
  assert.match(main, /webSecurity: true/);
  assert.match(main, /setWindowOpenHandler/);
  assert.match(main, /will-navigate/);
  assert.match(main, /setPermissionRequestHandler/);
  assert.match(main, /safeStorage/);
  assert.doesNotMatch(main, /app\.getPath\('resources'\)/);
  assert.match(main, /process\.resourcesPath/);
  assert.match(main, /appendSwitch\('disable-gpu'\)/);
});

test('preload usa contextBridge e não expõe require', () => {
  const preload = ler('windows/preload.js');
  assert.match(preload, /contextBridge\.exposeInMainWorld/);
  assert.doesNotMatch(preload, /exposeInMainWorld\(['"]electron/);
});

test('assets visuais foram gerados com assinaturas válidas', () => {
  const ico = fs.readFileSync(path.join(raiz, 'assets/icons/agrotax.ico'));
  assert.equal(ico.readUInt16LE(0), 0);
  assert.equal(ico.readUInt16LE(2), 1);
  const png = fs.readFileSync(path.join(raiz, 'assets/branding/agrotax-icon-1024.png'));
  assert.deepEqual(Array.from(png.subarray(0, 8)), [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(png.readUInt32BE(16), 1024);
});

test('originais do site não foram modificados pelo empacotamento', () => {
  const original = fs.readFileSync(path.join(raizProjeto, 'front-end/js/utilitarios.js'), 'utf8');
  const copia = fs.readFileSync(path.join(raiz, 'backup/config/app.js'), 'utf8');
  assert.ok(original.includes("/api"));
  assert.ok(copia.includes("express.static(path.join(raizProjeto, 'front-end'))"));
  const backup = fs.readFileSync(path.join(raiz, 'backup/front-end/index.html'), 'utf8');
  assert.equal(backup, fs.readFileSync(path.join(raizProjeto, 'front-end/index.html'), 'utf8'));
});

test('sem segredos embutidos nos fontes dos aplicativos', () => {
  const arquivos = [
    'shared/config/app.config.json',
    'windows/main.js',
    'windows/preload.js',
    'android/app/src/main/java/br/com/agrotax/app/MainActivity.java',
  ];
  for (const arquivo of arquivos) {
    const conteudo = ler(arquivo);
    assert.doesNotMatch(conteudo, /BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY/);
    assert.doesNotMatch(conteudo, /TOKEN_ADMIN\s*=\s*['"][^'"]{8,}/);
  }
});

test('build Windows não depende de Wine e gera portátil + instalador', () => {
  const pkg = JSON.parse(ler('package.json'));
  assert.deepEqual(pkg.build.win.target, [{ target: 'portable', arch: ['x64'] }]);
  assert.equal(pkg.build.win.signAndEditExecutable, false);
  assert.equal(pkg.build.win.executableName, 'Agrotax');
  assert.equal(pkg.build.win.requestedExecutionLevel, 'asInvoker');
  assert.equal(pkg.build.win.forceCodeSigning, false);
  assert.ok(pkg.build.win.signingHashAlgorithms.includes('sha256'));
  assert.ok(pkg.build.win.rfc3161TimeStampServer);
  assert.ok(pkg.build.files.includes('!node_modules/**/*'));
  const codigo = ler('scripts/build-windows.js');
  assert.ok(codigo.includes('Agrotax.exe'));
  assert.ok(codigo.includes('Agrotax-Setup.exe'));
  assert.match(codigo, /--prepackaged/);
});

test('marcação de PE e instalador usam ferramentas locais', () => {
  const marcacao = ler('scripts/mark-exe.js');
  const instalador = ler('scripts/make-installer.js');
  assert.match(marcacao, /await import\('resedit'\)/);
  assert.match(marcacao, /replaceIconsForResource/);
  assert.match(marcacao, /setProductVersion/);
  assert.match(instalador, /\.toolchain\/nsis/);
  assert.match(instalador, /makensis/);
  assert.match(instalador, /Section "Uninstall"/);
});

test('instalador Windows usa NSIS nativo sem bwrap', () => {
  const codigo = ler('scripts/make-installer.js');
  assert.match(codigo, /process\.platform === 'win32'/);
  assert.match(codigo, /makensisWindows/);
  assert.match(codigo, /NSIS_PATH/);
});

test('artefatos finais Windows não são reescritos após a compilação', () => {
  const instalador = ler('scripts/make-installer.js');
  const build = ler('scripts/build-windows.js');
  assert.match(instalador, /VIProductVersion/);
  assert.match(instalador, /VIAddVersionKey/);
  assert.match(instalador, /EstimatedSize/);
  assert.match(instalador, /QuietUninstallString/);
  assert.match(instalador, /MUI2\.nsh/);
  assert.doesNotMatch(instalador, /marcaExecutavel/);
  assert.match(build, /marcaExecutavel\(exeDesempacotado/);
  assert.doesNotMatch(build, /marcaExecutavel\(portatil/);
  assert.match(build, /for \(const alvo of \[portatil, instalador, desempacotado, payload, scriptNsis/);
});

test('assinatura e Microsoft Store ficam preparadas sem certificados embutidos', () => {
  const assinatura = ler('scripts/sign-windows.js');
  assert.match(assinatura, /signtool/);
  assert.match(assinatura, /SHA256/);
  assert.match(assinatura, /timestamp/i);
  assert.doesNotMatch(assinatura, /BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY/);
  const loja = ler('scripts/build-store.js');
  assert.match(loja, /AGROTAX_STORE_IDENTITY_NAME/);
  assert.match(loja, /AGROTAX_STORE_PUBLISHER/);
  assert.match(loja, /appx/);
  const verificacao = ler('scripts/verify-windows.js');
  assert.match(verificacao, /OriginalFilename/);
  assert.match(verificacao, /LegalTrademarks/);
});

test('main restringe sessoes, arquivos e permissoes', () => {
  const main = ler('windows/main.js');
  assert.match(main, /webviewTag: false/);
  assert.match(main, /setPermissionCheckHandler/);
  assert.match(main, /caminhoPermitido/);
  assert.match(main, /CHAVES_SESSAO/);
  assert.match(main, /setAppUserModelId/);
});

test('abertura e modo offline usam o icone personalizado', () => {
  assert.match(ler('windows/splash.html'), /agrotax-icon-512\.png/);
  assert.match(ler('windows/offline.html'), /agrotax-icon-512\.png/);
});

test('build Linux gera .deb e AppImage com metadados oficiais', () => {
  const pkg = JSON.parse(ler('package.json'));
  assert.deepEqual(pkg.build.linux.target, [
    { target: 'deb', arch: ['x64'] },
    { target: 'AppImage', arch: ['x64'] },
  ]);
  assert.equal(pkg.build.linux.maintainer, 'AgroTax');
  assert.equal(pkg.homepage, urlOficial);
  const codigo = ler('scripts/build-linux.js');
  assert.ok(codigo.includes('Agrotax.deb'));
  assert.ok(codigo.includes('Agrotax.AppImage'));
  assert.ok(codigo.includes('Agrotax-Linux'));
  assert.ok(codigo.includes('Agrotax-Portable'));
});

test('Electron usa ícones PNG no Linux e informa a plataforma real', () => {
  const png = fs.readFileSync(path.join(raiz, 'assets/linux/512x512.png'));
  assert.deepEqual(Array.from(png.subarray(0, 8)), [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(png.readUInt32BE(16), 512);
  const main = ler('windows/main.js');
  const preload = ler('windows/preload.js');
  assert.match(main, /assets\/branding\/agrotax-icon-512\.png/);
  assert.match(main, /plataforma: process\.platform/);
  assert.match(preload, /const plataforma =/);
});

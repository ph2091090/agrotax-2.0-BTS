const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { raizApp } = require('./windows-metadata');

const pastaSaida = path.join(raizApp, 'build', 'windows');

// Assinatura Authenticode opcional. Nenhum certificado e embutido no projeto:
// o build continua funcionando sem certificado e a assinatura so acontece
// quando as variaveis abaixo sao fornecidas pelo responsavel pela distribuicao.
//
// Variaveis aceitas:
//   AGROTAX_SIGN_PFX       caminho do arquivo .pfx
//   AGROTAX_SIGN_PASSWORD  senha do .pfx
//   AGROTAX_SIGN_SHA1      thumbprint de um certificado instalado no Windows
//   AGROTAX_SIGN_TIMESTAMP URL RFC 3161 (padrao: DigiCert)
//   SIGNTOOL               caminho do signtool.exe
// Tambem aceita CSC_LINK/WIN_CSC_LINK (caminho ou base64) e
// CSC_KEY_PASSWORD/WIN_CSC_KEY_PASSWORD, seguindo a convencao do electron-builder.

function encontrarSigntool() {
  if (process.env.SIGNTOOL && fs.existsSync(process.env.SIGNTOOL)) return process.env.SIGNTOOL;

  const noPath = spawnSync('where', ['signtool.exe'], { encoding: 'utf8' });
  if (noPath.status === 0) {
    const encontrado = noPath.stdout.split(/\r?\n/).map((linha) => linha.trim()).find((linha) => linha && fs.existsSync(linha));
    if (encontrado) return encontrado;
  }

  const raizes = [
    path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Windows Kits'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Windows Kits'),
  ];
  const candidatos = [];
  for (const raiz of raizes) {
    if (!fs.existsSync(raiz)) continue;
    for (const versao of fs.readdirSync(raiz)) {
      for (const arquitetura of ['x64', 'x86']) {
        const candidato = path.join(raiz, versao, 'bin', versao, arquitetura, 'signtool.exe');
        if (fs.existsSync(candidato)) candidatos.push(candidato);
      }
    }
  }
  return candidatos.sort().pop() || '';
}

function prepararCertificado() {
  let pfx = process.env.AGROTAX_SIGN_PFX || process.env.WIN_CSC_LINK || process.env.CSC_LINK || '';
  const sha1 = process.env.AGROTAX_SIGN_SHA1 || '';
  const senha = process.env.AGROTAX_SIGN_PASSWORD || process.env.WIN_CSC_KEY_PASSWORD || process.env.CSC_KEY_PASSWORD || '';
  const timestamp = process.env.AGROTAX_SIGN_TIMESTAMP || 'http://timestamp.digicert.com';
  let temporario = '';

  if (pfx && !fs.existsSync(pfx)) {
    try {
      const conteudo = Buffer.from(pfx, 'base64');
      if (conteudo.length > 1000 && conteudo[0] === 0x30) {
        temporario = path.join(os.tmpdir(), `agrotax-assinatura-${process.pid}.pfx`);
        fs.writeFileSync(temporario, conteudo, { mode: 0o600 });
        pfx = temporario;
      } else {
        pfx = '';
      }
    } catch (erro) {
      pfx = '';
    }
  }

  return { pfx, sha1, senha, timestamp, temporario };
}

function limparTemporario(temporario) {
  if (temporario) {
    try { fs.rmSync(temporario, { force: true }); } catch (erro) { /* ignora */ }
  }
}

function assinarArquivo(signtool, credenciais, arquivo) {
  const argumentos = ['sign', '/fd', 'SHA256', '/td', 'SHA256', '/tr', credenciais.timestamp];
  if (credenciais.sha1) {
    argumentos.push('/sha1', credenciais.sha1);
  } else {
    argumentos.push('/f', credenciais.pfx);
    if (credenciais.senha) argumentos.push('/p', credenciais.senha);
  }
  argumentos.push(arquivo);

  console.log('[agrotax] assinando ' + path.basename(arquivo) + '...');
  const resultado = spawnSync(signtool, argumentos, { stdio: 'inherit' });
  if (resultado.status !== 0) throw new Error('signtool falhou ao assinar ' + arquivo);

  const verificacao = spawnSync(signtool, ['verify', '/pa', '/v', arquivo], { stdio: 'inherit' });
  if (verificacao.status !== 0) throw new Error('signtool nao conseguiu verificar ' + arquivo);
}

function assinarSeConfigurado(arquivos) {
  const credenciais = prepararCertificado();
  if (!credenciais.pfx && !credenciais.sha1) {
    console.log('[agrotax] assinatura Authenticode nao configurada; executaveis seguem sem assinatura.');
    limparTemporario(credenciais.temporario);
    return false;
  }

  const signtool = encontrarSigntool();
  if (!signtool) {
    limparTemporario(credenciais.temporario);
    throw new Error(
      'Certificado configurado, mas o signtool.exe nao foi encontrado. ' +
      'Instale o Windows SDK (Signing Tools) ou defina SIGNTOOL com o caminho do signtool.exe.'
    );
  }

  try {
    for (const arquivo of arquivos.filter((item) => fs.existsSync(item))) {
      assinarArquivo(signtool, credenciais, arquivo);
    }
  } finally {
    limparTemporario(credenciais.temporario);
  }
  return true;
}

module.exports = { assinarSeConfigurado, encontrarSigntool };

if (require.main === module) {
  const padrao = [
    path.join(pastaSaida, 'Agrotax.exe'),
    path.join(pastaSaida, 'Agrotax-Setup.exe'),
    path.join(pastaSaida, 'win-unpacked', 'Agrotax.exe'),
  ];
  const arquivos = process.argv.slice(2).length
    ? process.argv.slice(2).map((item) => path.resolve(item))
    : padrao;
  try {
    assinarSeConfigurado(arquivos);
  } catch (erro) {
    console.error(erro.message);
    process.exit(1);
  }
}

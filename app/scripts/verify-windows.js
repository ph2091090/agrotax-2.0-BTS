const fs = require('fs');
const path = require('path');
const { raizApp, metadadosWindows } = require('./windows-metadata');

const esperado = metadadosWindows();
const pastaSaida = path.join(raizApp, 'build', 'windows');

const alvosPadrao = [
  path.join(pastaSaida, 'Agrotax.exe'),
  path.join(pastaSaida, 'Agrotax-Setup.exe'),
  path.join(pastaSaida, 'win-unpacked', 'Agrotax.exe'),
];

function arquivosParaVerificar() {
  const argumentos = process.argv.slice(2);
  return argumentos.length ? argumentos.map((item) => path.resolve(item)) : alvosPadrao;
}

function lerIcones(ResEdit, recursos) {
  return ResEdit.Resource.IconGroupEntry.fromEntries(recursos.entries)
    .reduce((total, grupo) => total + grupo.icons.length, 0);
}

async function verificar(arquivo) {
  const ResEdit = await import('resedit');
  const problemas = [];
  const exe = ResEdit.NtExecutable.from(fs.readFileSync(arquivo));
  const recursos = ResEdit.NtExecutableResource.from(exe);
  const versoes = ResEdit.Resource.VersionInfo.fromEntries(recursos.entries);
  if (!versoes.length) {
    problemas.push('recurso de versao ausente');
  }

  // O invólucro portátil do electron-builder usa codepage 1252 e não possui
  // InternalName/OriginalFilename próprios. Os demais executáveis usam 1200.
  const idiomas = versoes.length ? versoes[0].getAvailableLanguages() : [];
  const idioma = idiomas[0] || { lang: 1033, codepage: 1200 };
  const valores = versoes.length ? versoes[0].getStringValues(idioma) : {};
  const conferir = (chave, valor) => {
    if (valores[chave] !== valor) problemas.push(`${chave}: "${valores[chave] || ''}" (esperado "${valor}")`);
  };
  const completo = /Agrotax-Setup\.exe$/i.test(arquivo) || /win-unpacked[\\/]/i.test(arquivo);

  conferir('CompanyName', esperado.empresa);
  conferir('ProductName', esperado.produto);
  conferir('FileDescription', esperado.descricao);
  conferir('LegalCopyright', esperado.copyright);
  conferir('LegalTrademarks', esperado.marca);

  if (completo) {
    conferir('InternalName', esperado.nomeInterno);
    conferir('OriginalFilename', path.basename(arquivo));
    conferir('FileVersion', esperado.versao.texto);
    conferir('ProductVersion', esperado.versao.texto);
  } else {
    if (!String(valores.FileVersion || '').startsWith(esperado.versao.curta)) {
      problemas.push(`FileVersion: "${valores.FileVersion || ''}" (esperado iniciar com "${esperado.versao.curta}")`);
    }
    if (!String(valores.ProductVersion || '').startsWith(esperado.versao.curta)) {
      problemas.push(`ProductVersion: "${valores.ProductVersion || ''}" (esperado iniciar com "${esperado.versao.curta}")`);
    }
  }

  if (/electron/i.test(valores.ProductName || '') || /github/i.test(valores.CompanyName || '')) {
    problemas.push('metadados ainda apontam para o Electron/GitHub');
  }

  const icones = lerIcones(ResEdit, recursos);
  if (icones < 7) problemas.push(`apenas ${icones} icone(s) no grupo de recursos (esperado 7)`);

  return { arquivo, valores, icones, problemas, tamanho: fs.statSync(arquivo).size };
}

async function main() {
  const arquivos = arquivosParaVerificar().filter((arquivo) => fs.existsSync(arquivo));
  if (!arquivos.length) {
    console.error('Nenhum executavel encontrado para verificar. Gere o build antes.');
    process.exit(1);
  }

  let falhas = 0;
  for (const arquivo of arquivos) {
    const resultado = await verificar(arquivo);
    console.log(`\n${resultado.arquivo}`);
    console.log(`  tamanho: ${resultado.tamanho} bytes`);
    console.log(`  versao: ${resultado.valores.FileVersion || '?'} | empresa: ${resultado.valores.CompanyName || '?'}`);
    console.log(`  produto: ${resultado.valores.ProductName || '?'} | descricao: ${resultado.valores.FileDescription || '?'}`);
    console.log(`  icones: ${resultado.icones}`);
    if (resultado.problemas.length) {
      falhas += 1;
      for (const problema of resultado.problemas) console.log(`  FALHA: ${problema}`);
    } else {
      console.log('  OK: metadados e icone conferem.');
    }
  }

  if (falhas) {
    console.error(`\n${falhas} executavel(is) com metadados incorretos.`);
    process.exit(1);
  }
  console.log('\nTodos os executaveis possuem os metadados oficiais do AgroTax.');
}

main().catch((erro) => {
  console.error(erro);
  process.exit(1);
});

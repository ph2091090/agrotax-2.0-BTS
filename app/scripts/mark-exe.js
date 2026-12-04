const fs = require('fs');
const path = require('path');
const { metadadosWindows } = require('./windows-metadata');

async function marcaExecutavel(caminhoExe, caminhoIco, config) {
  const ResEdit = await import('resedit');
  const dados = config || metadadosWindows();
  const buffer = fs.readFileSync(caminhoExe);
  const exe = ResEdit.NtExecutable.from(buffer);
  const recursos = ResEdit.NtExecutableResource.from(exe);

  const arquivoIcones = ResEdit.Data.IconFile.from(fs.readFileSync(caminhoIco));
  const grupos = ResEdit.Resource.IconGroupEntry.fromEntries(recursos.entries);
  const idIcone = grupos.length ? grupos[0].id : 1;
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(
    recursos.entries,
    idIcone,
    1033,
    arquivoIcones.icons.map((item) => item.data)
  );

  const versoes = ResEdit.Resource.VersionInfo.fromEntries(recursos.entries);
  const versao = versoes.length ? versoes[0] : ResEdit.Resource.VersionInfo.createEmpty();
  versao.setFileVersion(dados.versao.maior, dados.versao.menor, dados.versao.patch, dados.versao.build, 1033);
  versao.setProductVersion(dados.versao.maior, dados.versao.menor, dados.versao.patch, dados.versao.build, 1033);
  versao.setStringValues({ lang: 1033, codepage: 1200 }, {
    CompanyName: dados.empresa,
    FileDescription: dados.descricao,
    FileVersion: dados.versao.texto,
    InternalName: dados.nomeInterno,
    LegalCopyright: dados.copyright,
    LegalTrademarks: dados.marca,
    OriginalFilename: path.basename(caminhoExe),
    ProductName: dados.produto,
    ProductVersion: dados.versao.texto,
    Comments: 'AGROTAX - ' + dados.site,
  });
  versao.outputToResourceEntries(recursos.entries);

  recursos.outputResource(exe);
  fs.writeFileSync(caminhoExe, Buffer.from(exe.generate()));
  console.log('[agrotax] icone e metadados aplicados: ' + path.basename(caminhoExe));
}

module.exports = { marcaExecutavel };

if (require.main === module) {
  const [, , exe, ico] = process.argv;
  if (!exe || !ico) {
    console.error('Uso: node mark-exe.js <exe> <ico>');
    process.exit(1);
  }
  marcaExecutavel(exe, ico).catch((erro) => {
    console.error(erro);
    process.exit(1);
  });
}

// Gera uma cópia consistente do SQLite (inclusive com o servidor rodando).
// Uso: npm run banco:backup
const fs = require('fs');
const path = require('path');
const banco = require('../src/config/conexaoBanco');
const { arquivoBanco } = require('../src/config/ambiente');

async function main() {
  if (arquivoBanco === ':memory:') throw new Error('Banco em memória não pode ser copiado.');
  if (!fs.existsSync(arquivoBanco)) throw new Error(`Banco não encontrado em ${arquivoBanco}. Rode "npm run banco" primeiro.`);

  const pasta = path.resolve(__dirname, '..', 'dados', 'backups');
  fs.mkdirSync(pasta, { recursive: true });
  const carimbo = new Date().toISOString().replace(/[:.]/g, '-');
  const destino = path.join(pasta, `agrotax-${carimbo}.db`);

  await banco.backup(destino);
  const tamanho = (fs.statSync(destino).size / 1024).toFixed(1);
  console.log(`Backup criado: ${destino} (${tamanho} KB)`);
}

main().catch((erro) => {
  console.error(`Falha no backup: ${erro.message}`);
  process.exit(1);
});

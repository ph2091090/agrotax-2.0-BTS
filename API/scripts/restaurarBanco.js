// Restaura um backup SQLite. Pare o servidor antes de executar.
// Uso: npm run banco:restaurar -- dados/backups/agrotax-2026-01-01T12-00-00-000Z.db
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const { arquivoBanco } = require('../src/config/ambiente');

const origem = process.argv[2];
if (!origem) {
  console.error('Informe o arquivo de backup. Ex.: npm run banco:restaurar -- dados/backups/agrotax-....db');
  process.exit(1);
}
if (arquivoBanco === ':memory:') {
  console.error('ARQUIVO_BANCO=:memory: não usa arquivo para restaurar.');
  process.exit(1);
}

const caminhoOrigem = path.resolve(process.cwd(), origem);
if (!fs.existsSync(caminhoOrigem)) {
  console.error(`Backup não encontrado: ${caminhoOrigem}`);
  process.exit(1);
}

const teste = new Database(caminhoOrigem, { readonly: true });
try {
  const tabelas = teste.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((t) => t.name);
  if (!tabelas.includes('produtos') || !tabelas.includes('regras_tributarias')) {
    throw new Error('O arquivo não parece ser um banco do AgroTax.');
  }
} finally {
  teste.close();
}

fs.mkdirSync(path.dirname(arquivoBanco), { recursive: true });
if (fs.existsSync(arquivoBanco)) {
  const seguro = `${arquivoBanco}.antes-de-restaurar-${Date.now()}`;
  fs.copyFileSync(arquivoBanco, seguro);
  console.log(`Banco atual preservado em: ${seguro}`);
}
fs.copyFileSync(caminhoOrigem, arquivoBanco);
for (const sufixo of ['-wal', '-shm']) {
  const extra = `${arquivoBanco}${sufixo}`;
  if (fs.existsSync(extra)) fs.unlinkSync(extra);
}
console.log(`Backup restaurado em: ${arquivoBanco}`);
console.log('Inicie o servidor novamente com "npm start" ou ./iniciar.sh.');

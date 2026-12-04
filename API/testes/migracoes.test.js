// Regressão: bancos antigos usavam a coluna "unidade". A migração deve copiar
// esses valores uma única vez e nunca sobrescrever um cadastro novo a cada
// reinício do servidor (o default legado é "un").
const fs = require('fs');
const os = require('os');
const path = require('path');
const Database = require('better-sqlite3');

const arquivo = path.join(os.tmpdir(), `agrotax-migracao-${process.pid}-${Date.now()}.db`);
process.env.ARQUIVO_BANCO = arquivo;
process.env.NODE_ENV = 'test';

// Cria o banco no formato antigo, antes de abrir a conexão do projeto.
{
  const antigo = new Database(arquivo);
  antigo.exec(`
    CREATE TABLE produtos (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      nome       TEXT NOT NULL,
      ncm        TEXT NOT NULL UNIQUE,
      descricao  TEXT,
      categoria  TEXT,
      unidade    TEXT NOT NULL DEFAULT 'un',
      ativo      INTEGER NOT NULL DEFAULT 1,
      criado_em  TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  const inserir = antigo.prepare('INSERT INTO produtos (nome, ncm, unidade) VALUES (?, ?, ?)');
  inserir.run('Boi legado', '9111.11.11', 'cab');
  inserir.run('Leite legado', '9111.11.12', 'L');
  inserir.run('Soja legada', '9111.11.13', 'kg');
  antigo.close();
}

const test = require('node:test');
const assert = require('node:assert/strict');
const { iniciarBanco } = require('../iniciarBanco');
const banco = require('../src/config/conexaoBanco');

const unidadeDe = (nome) =>
  banco.prepare('SELECT unidade_medida FROM produtos WHERE nome = ?').get(nome).unidade_medida;

test('migração copia unidades antigas e preserva cadastros novos após reiniciar', () => {
  iniciarBanco();

  assert.equal(unidadeDe('Boi legado'), 'cab');
  assert.equal(unidadeDe('Leite legado'), 'L');
  assert.equal(unidadeDe('Soja legada'), 'kg');

  // Simula um cadastro feito pela versão nova: grava só "unidade_medida".
  // A coluna legada "unidade" fica com o default 'un'.
  banco
    .prepare(
      "INSERT INTO produtos (nome, ncm, categoria, descricao, unidade_medida, ativo) VALUES (?, ?, ?, ?, ?, 1)"
    )
    .run('Produto novo kg', '9222.22.22', 'Grãos', 'Teste de regressão', 'kg');

  // Simula o próximo start do servidor, que roda a migração novamente.
  require('../banco/migracoes').migrar();

  assert.equal(unidadeDe('Produto novo kg'), 'kg');
  assert.equal(unidadeDe('Boi legado'), 'cab');
  assert.equal(unidadeDe('Leite legado'), 'L');
});

test.after(() => {
  banco.close();
  for (const sufixo of ['', '-wal', '-shm']) {
    try {
      fs.unlinkSync(arquivo + sufixo);
    } catch (erro) {
      /* arquivo já removido */
    }
  }
});

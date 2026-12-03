// Cria as tabelas, aplica migrações e carrega os dados iniciais. Seguro rodar várias vezes.
// Uso manual: npm run banco   (o servidor também chama isto ao iniciar)
//
// Bancos criados pela versão 2.0 continuam válidos: as colunas novas são adicionadas
// por migração automática, sem apagar produtos, regras, simulações ou contatos.
const fs = require('fs');
const path = require('path');
const banco = require('./src/config/conexaoBanco');
const { migrar: migrarProdutosPrecos } = require('./banco/migracoes');

function colunas(tabela) {
  return new Set(banco.prepare(`PRAGMA table_info(${tabela})`).all().map((c) => c.name));
}

function adicionarColunas(tabela, definicoes) {
  const existentes = colunas(tabela);
  for (const [nome, definicao] of Object.entries(definicoes)) {
    if (!existentes.has(nome)) banco.exec(`ALTER TABLE ${tabela} ADD COLUMN ${nome} ${definicao}`);
  }
}

// A versão 2.0 tinha uma chave UNIQUE sem estado_origem/estado_destino. Para permitir
// regras específicas por UF sem apagar dados, recriamos a tabela só quando ela é antiga.
function migrarRegrasTributarias() {
  const existentes = colunas('regras_tributarias');
  if (!existentes.size) return; // ainda não existe; o schema.sql cria
  if (existentes.has('estado_origem') && existentes.has('estado_destino') && existentes.has('status')) return;

  const expr = (nome, padrao) => (existentes.has(nome) ? `COALESCE(${nome}, ${padrao})` : padrao);
  const sqlNova = `
    CREATE TABLE regras_tributarias (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      tributo        TEXT NOT NULL CHECK (tributo IN ('ICMS','IPI','PIS','COFINS','FUNRURAL','SENAR')),
      produto_id     INTEGER NOT NULL DEFAULT 0,
      regime         TEXT NOT NULL DEFAULT '*',
      operacao       TEXT NOT NULL DEFAULT '*',
      estado_origem  TEXT NOT NULL DEFAULT '*',
      estado_destino TEXT NOT NULL DEFAULT '*',
      aliquota       REAL NOT NULL CHECK (aliquota >= 0 AND aliquota <= 100),
      vigente_desde  TEXT NOT NULL,
      vigente_ate    TEXT,
      fonte          TEXT,
      status         TEXT NOT NULL DEFAULT 'ativa' CHECK (status IN ('ativa','inativa')),
      observacao     TEXT,
      criado_em      TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (tributo, produto_id, regime, operacao, estado_origem, estado_destino, vigente_desde)
    )`;

  banco.transaction(() => {
    banco.exec('ALTER TABLE regras_tributarias RENAME TO regras_tributarias_antiga');
    banco.exec(sqlNova);
    banco.exec(`
      INSERT INTO regras_tributarias
        (id, tributo, produto_id, regime, operacao, estado_origem, estado_destino, aliquota,
         vigente_desde, vigente_ate, fonte, status, observacao, criado_em)
      SELECT id, tributo, produto_id, regime, operacao, '*', '*', aliquota,
             vigente_desde, vigente_ate,
             ${expr('fonte', "'Demonstração AgroTax — validar com contador'")},
             'ativa', ${expr('observacao', 'NULL')},
             ${expr('criado_em', "datetime('now')")}
        FROM regras_tributarias_antiga`);
    banco.exec('DROP TABLE regras_tributarias_antiga');
  })();
}

function migrar() {
  adicionarColunas('produtos', {
    descricao: 'TEXT',
    categoria: 'TEXT',
    unidade_medida: "TEXT NOT NULL DEFAULT 'kg'",
    criado_em: 'TEXT',
  });
  banco.exec("UPDATE produtos SET unidade_medida = 'kg' WHERE unidade_medida IS NULL OR TRIM(unidade_medida) = ''");
  banco.exec('UPDATE produtos SET criado_em = datetime(\'now\') WHERE criado_em IS NULL');

  migrarRegrasTributarias();
  adicionarColunas('regras_tributarias', {
    estado_origem: "TEXT NOT NULL DEFAULT '*'",
    estado_destino: "TEXT NOT NULL DEFAULT '*'",
    fonte: 'TEXT',
    status: "TEXT NOT NULL DEFAULT 'ativa'",
    criado_em: 'TEXT',
  });
  banco.exec("UPDATE regras_tributarias SET estado_origem = '*' WHERE estado_origem IS NULL");
  banco.exec("UPDATE regras_tributarias SET estado_destino = '*' WHERE estado_destino IS NULL");
  banco.exec("UPDATE regras_tributarias SET status = 'ativa' WHERE status IS NULL");
  banco.exec("UPDATE regras_tributarias SET criado_em = datetime('now') WHERE criado_em IS NULL");

  // Preço, imagem, histórico e demais campos do catálogo (migração própria).
  migrarProdutosPrecos();
}

function iniciarBanco() {
  banco.exec(fs.readFileSync(path.join(__dirname, 'banco', 'schema.sql'), 'utf8'));
  migrar(); // atualiza bancos criados por versões anteriores sem apagar dados
  banco.exec(fs.readFileSync(path.join(__dirname, 'banco', 'dados_iniciais.sql'), 'utf8'));
}

module.exports = { iniciarBanco };

if (require.main === module) {
  iniciarBanco();
  const n = banco.prepare('SELECT COUNT(*) AS n FROM produtos').get().n;
  const comPreco = banco.prepare('SELECT COUNT(*) AS n FROM produtos WHERE preco_centavos IS NOT NULL').get().n;
  const r = banco.prepare('SELECT COUNT(*) AS n FROM regras_tributarias').get().n;
  console.log(`Banco pronto. Produtos cadastrados: ${n} (com preço: ${comPreco}). Regras tributárias: ${r}.`);
}

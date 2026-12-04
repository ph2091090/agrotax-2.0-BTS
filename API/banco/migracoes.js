// Migrações não destrutivas para bancos criados por versões anteriores.
// Cada passo confere a estrutura antes de alterar: pode rodar quantas vezes quiser.
const banco = require('../src/config/conexaoBanco');

const COLUNAS_PRODUTOS = {
  categoria: "TEXT NOT NULL DEFAULT ''",
  descricao: "TEXT NOT NULL DEFAULT ''",
  unidade_medida: "TEXT NOT NULL DEFAULT 'kg'",
  preco_centavos: 'INTEGER',
  imagem_url: "TEXT NOT NULL DEFAULT ''",
  criado_em: "TEXT NOT NULL DEFAULT ''",
  atualizado_em: "TEXT NOT NULL DEFAULT ''",
};

function colunas(tabela) {
  return new Set(banco.prepare(`PRAGMA table_info(${tabela})`).all().map((c) => c.name));
}

function migrarProdutos() {
  const existentes = colunas('produtos');
  const tinhaUnidadeMedida = existentes.has('unidade_medida');
  for (const [nome, definicao] of Object.entries(COLUNAS_PRODUTOS)) {
    if (!existentes.has(nome)) {
      banco.exec(`ALTER TABLE produtos ADD COLUMN ${nome} ${definicao}`);
      console.log(`[migração] produtos.${nome} criado`);
    }
  }
  // Uma versão intermediária usava a coluna "unidade"; copia os valores para
  // "unidade_medida" antes de qualquer outra rotina depender do novo nome.
  //
  // Se "unidade_medida" acabou de ser criada, todas as linhas antigas receberam
  // o default 'kg', então o valor legado de "unidade" é a fonte da verdade.
  // Se a coluna já existia, copia apenas onde estiver vazia: assim um produto
  // novo cadastrado como 'kg' NÃO é sobrescrito pelo default legado 'un' a cada
  // reinício do servidor.
  if (existentes.has('unidade')) {
    const filtro = tinhaUnidadeMedida
      ? "(unidade_medida IS NULL OR TRIM(unidade_medida) = '')"
      : '1 = 1';
    banco.exec(`
      UPDATE produtos
         SET unidade_medida = unidade
       WHERE unidade IS NOT NULL AND TRIM(unidade) <> ''
         AND ${filtro}
    `);
  }

  // Registros antigos ficam com data de atualização preenchida.
  banco.prepare("UPDATE produtos SET criado_em = datetime('now') WHERE criado_em = '' OR criado_em IS NULL").run();
  banco.prepare("UPDATE produtos SET atualizado_em = datetime('now') WHERE atualizado_em = '' OR atualizado_em IS NULL").run();
  banco.exec('CREATE INDEX IF NOT EXISTS idx_produtos_ativo ON produtos (ativo)');
  banco.exec('CREATE INDEX IF NOT EXISTS idx_produtos_categoria ON produtos (categoria)');
}

function migrarPrecos() {
  banco.exec(`
    CREATE TABLE IF NOT EXISTS produto_precos (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      produto_id     INTEGER NOT NULL REFERENCES produtos(id) ON DELETE CASCADE,
      preco_centavos INTEGER NOT NULL CHECK (preco_centavos >= 0),
      vigente_desde  TEXT NOT NULL DEFAULT (datetime('now')),
      observacao     TEXT,
      criado_em      TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_produto_precos_produto ON produto_precos (produto_id, criado_em);
  `);

  // Se já existe preço no cadastro e o histórico está vazio, cria o primeiro registro.
  const pendentes = banco
    .prepare(
      `SELECT p.id, p.preco_centavos, p.atualizado_em
         FROM produtos p
        WHERE p.preco_centavos IS NOT NULL
          AND NOT EXISTS (SELECT 1 FROM produto_precos h WHERE h.produto_id = p.id)`
    )
    .all();
  const inserir = banco.prepare(
    'INSERT INTO produto_precos (produto_id, preco_centavos, vigente_desde, observacao) VALUES (?, ?, ?, ?)'
  );
  for (const produto of pendentes) {
    inserir.run(produto.id, produto.preco_centavos, produto.atualizado_em || new Date().toISOString(), 'Migração automática');
  }
}

function migrar() {
  migrarProdutos();
  migrarPrecos();
}

module.exports = { migrar };

if (require.main === module) {
  migrar();
  console.log('Migrações aplicadas.');
}
